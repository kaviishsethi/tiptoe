//! Each rule, and each way of being refused.

mod common;

use common::{code, key, public, World, DOLLAR, REFUSED, START};
use soroban_sdk::{
    testutils::{Address as _, Ledger},
    vec, Address, IntoVal, Vec,
};
use tiptoe_burglar::{Burglar, BurglarClient};
use tiptoe_interfaces::Asset::{Bills, Cash, Gold, Stocks};
use tiptoe_vault::{Plan, Stage, VaultError as E, DEMO_YEAR, MAX_STAGES, YEAR};

const DAY: u64 = 86_400;

fn no(error: E) -> Result<(), u32> {
    Err(error as u32)
}

// Opening a fund

#[test]
fn a_fund_belongs_to_the_key_that_approved_it() {
    let w = World::new();
    let fund = w.open(&key(1), 18, false);
    let state = w.vault.fund(&fund);
    assert_eq!(state.parent, w.account(&key(1)));
    assert_eq!(state.agent, Some(w.agent.clone()));
    assert_eq!((state.demo, state.created), (false, START));

    // The same key can open one for a second child.
    let second = w.open(&key(1), 10, false);
    assert_ne!(fund, second);
    assert_eq!(w.vault.fund(&second).parent, state.parent);
}

#[test]
fn opening_needs_that_exact_key_and_that_exact_plan() {
    let w = World::new();
    let unlock = w.now() + YEAR;
    let (plan, owner) = (w.plan(unlock), public(&w.env, &key(1)));
    let account = w.account(&key(1));
    let create = |agent: &Address, plan: &Plan| {
        code(w.vault.try_create_fund(&owner, agent, &unlock, &false, plan))
    };
    let args = (&owner, &w.agent, unlock, false, &plan).into_val(&w.env);

    assert_eq!(create(&w.agent, &plan), Err(REFUSED), "unsigned");
    let wrong = w.as_parent(&key(2), &account, "create_fund", args, || create(&w.agent, &plan));
    assert_eq!(wrong, Err(REFUSED), "another key");

    let looser = Plan { loss_cap: 50_000, ..plan.clone() };
    let args = (&owner, &w.agent, unlock, false, &plan).into_val(&w.env);
    let swapped = w.as_parent(&key(1), &account, "create_fund", args, || create(&w.agent, &looser));
    assert_eq!(swapped, Err(REFUSED), "a plan the parent did not sign");
}

#[test]
fn dates_must_be_ahead_and_within_thirty_years() {
    let w = World::new();
    let owner = public(&w.env, &key(1));
    let create = |unlock: u64, demo: bool| {
        let plan = w.plan(unlock.max(1));
        code(w.vault.mock_all_auths().try_create_fund(&owner, &w.agent, &unlock, &demo, &plan))
    };
    assert_eq!(create(w.now(), false), no(E::BadDate));
    assert_eq!(create(w.now() + 30 * YEAR + 1, false), no(E::BadDate));
    // A sped-up fund cannot pose as a real one: it lasts half an hour at most.
    assert_eq!(create(w.now() + 30 * DEMO_YEAR + 1, true), no(E::BadDate));
}

#[test]
fn impossible_plans_are_refused() {
    let w = World::new();
    let k = key(1);
    let fund = w.open(&k, 2, false);
    let unlock = w.vault.fund(&fund).unlock;
    let good = w.plan(unlock);
    let stage = good.stages.get_unchecked(0);
    let with = |stages: Vec<Stage>| Plan { stages, loss_cap: 20_000 };
    let one = |stage: Stage| with(vec![&w.env, stage]);
    let mut many = Vec::new(&w.env);
    for i in 0..=MAX_STAGES as u64 {
        many.push_back(Stage { until: unlock + i, ..stage.clone() });
    }

    let bad = [
        ("no stages", with(vec![&w.env])),
        ("too many stages", with(many)),
        ("cap above 5%", Plan { loss_cap: 50_001, ..good.clone() }),
        ("min above max", one(Stage { gold: World::range(20, 10), ..stage.clone() })),
        ("above 100%", one(Stage { stocks: World::range(0, 101), ..stage.clone() })),
        (
            "minimums above 100%",
            one(Stage {
                stocks: World::range(60, 80),
                bills: World::range(41, 50),
                ..stage.clone()
            }),
        ),
        ("ends before the unlock date", one(Stage { until: unlock - 1, ..stage.clone() })),
        ("stages out of order", with(vec![&w.env, stage.clone(), stage.clone()])),
    ];
    for (why, plan) in bad {
        assert_eq!(w.set_plan(&k, fund, &plan), no(E::BadPlan), "{why}");
    }
    assert_eq!(w.set_plan(&k, fund, &good), Ok(()));
}

// Putting money in

#[test]
fn yearly_totals_are_kept_in_storage() {
    let w = World::new();
    let fund = w.open(&key(1), 5, false);
    w.deposit(fund, 100);
    w.deposit(fund, 50);
    w.wait(3 * YEAR);
    w.deposit(fund, 25);
    let totals = [150, 150, 150, 175].map(|d| d * DOLLAR);
    assert_eq!(w.vault.fund(&fund).put_in, Vec::from_array(&w.env, totals));
}

#[test]
fn deposits_must_be_real_and_before_the_unlock_date() {
    let w = World::new();
    let fund = w.open(&key(1), 1, false);
    let deposit = |amount: i128| {
        let result = w.vault.mock_all_auths().try_deposit(&w.giver, &fund, &amount);
        w.env.set_auths(&[]);
        code(result)
    };
    assert_eq!(deposit(0), no(E::BadAmount));
    assert_eq!(deposit(-1), no(E::BadAmount));
    assert_eq!(code(w.vault.try_deposit(&w.giver, &fund, &1)), Err(REFUSED), "unsigned");
    w.wait(YEAR);
    assert_eq!(deposit(1), no(E::Ended));
}

#[test]
fn tokens_sent_straight_to_the_vault_belong_to_no_fund() {
    let w = World::new();
    let fund = w.open(&key(1), 1, false);
    w.deposit(fund, 100);
    let cash = w.tokens[0].mock_all_auths();
    cash.transfer(&w.giver, &w.vault.address, &(500 * DOLLAR));
    assert_eq!(w.value(fund), 100 * DOLLAR);
    assert_eq!(w.trade(fund, Cash, Stocks, 200), no(E::NotEnough));
}

// Monthly gifts

fn start(w: &World, fund: u64, dollars: i128) -> u32 {
    let expires = w.env.ledger().sequence() + 1_000;
    let amount = dollars * DOLLAR;
    let index = w.vault.mock_all_auths().start_monthly(&w.giver, &fund, &amount, &expires);
    w.env.set_auths(&[]);
    index
}

#[test]
fn a_gift_is_taken_once_a_month_and_missed_months_are_gone() {
    let w = World::new();
    let fund = w.open(&key(1), 5, false);
    let gift = start(&w, fund, 50);

    assert!(w.vault.collect(&fund, &gift));
    assert_eq!(code(w.vault.try_collect(&fund, &gift)), no(E::NotDue));

    // Nobody collects for just over three months: one month is taken, not four.
    w.wait(YEAR / 4 + DAY);
    assert!(w.vault.collect(&fund, &gift));
    assert_eq!(code(w.vault.try_collect(&fund, &gift)), no(E::NotDue));
    assert_eq!(w.value(fund), 100 * DOLLAR);
    assert_eq!(w.vault.monthly(&fund, &gift).next_due, START + YEAR / 12 * 4);
}

#[test]
fn a_giver_who_is_short_is_skipped_and_owes_nothing() {
    let w = World::new();
    let fund = w.open(&key(1), 5, false);
    let gift = start(&w, fund, 50);
    let elsewhere = Address::generate(&w.env);
    let cash = w.tokens[0].mock_all_auths();
    let all = cash.balance(&w.giver);
    cash.transfer(&w.giver, &elsewhere, &all);
    w.env.set_auths(&[]);

    assert!(!w.vault.collect(&fund, &gift));
    assert_eq!(code(w.vault.try_collect(&fund, &gift)), no(E::NotDue));
    w.tokens[0].mock_all_auths().transfer(&elsewhere, &w.giver, &all);
    w.env.set_auths(&[]);
    w.wait(YEAR / 12);
    assert!(w.vault.collect(&fund, &gift));
    assert_eq!(w.value(fund), 50 * DOLLAR);
}

#[test]
fn an_expired_allowance_skips_instead_of_failing() {
    let w = World::new();
    let fund = w.open(&key(1), 5, false);
    let gift = start(&w, fund, 50);
    w.env.ledger().set_sequence_number(w.env.ledger().sequence() + 1_001);
    assert!(!w.vault.collect(&fund, &gift));
}

#[test]
fn one_giver_can_support_two_children() {
    let w = World::new();
    let (first, second) = (w.open(&key(1), 5, false), w.open(&key(2), 5, false));
    let (a, b) = (start(&w, first, 10), start(&w, second, 20));
    for month in 1..=3 {
        assert!(w.vault.collect(&first, &a));
        assert!(w.vault.collect(&second, &b));
        assert_eq!(w.value(first), 10 * month * DOLLAR);
        assert_eq!(w.value(second), 20 * month * DOLLAR);
        w.wait(YEAR / 12);
    }
}

#[test]
fn only_the_giver_can_stop_a_gift() {
    let w = World::new();
    let fund = w.open(&key(1), 5, false);
    let gift = start(&w, fund, 50);
    assert_eq!(code(w.vault.try_stop_monthly(&fund, &gift)), Err(REFUSED));
    w.vault.mock_all_auths().stop_monthly(&fund, &gift);
    assert_eq!(code(w.vault.try_collect(&fund, &gift)), no(E::UnknownMonthly));
}

// Trading

#[test]
fn the_agent_can_trade_inside_the_plan() {
    let w = World::new();
    let fund = w.open(&key(1), 5, false);
    w.deposit(fund, 1_000);
    assert_eq!(w.trade(fund, Cash, Stocks, 600), Ok(()));
    assert_eq!(w.trade(fund, Cash, Gold, 100), Ok(()));
    // 0.1% of $700.
    assert_eq!(w.value(fund), 1_000 * DOLLAR - 7 * DOLLAR / 10);
    assert_eq!(w.vault.loss_used(&fund), 701, "rounded up, against the agent");
}

#[test]
fn only_the_current_agent_can_trade() {
    let w = World::new();
    let k = key(1);
    let fund = w.open(&k, 5, false);
    w.deposit(fund, 1_000);
    let unsigned = w.vault.try_rebalance(&fund, &w.fair, &Cash, &Stocks, &(600 * DOLLAR), &0);
    assert_eq!(code(unsigned), Err(REFUSED));

    let args = (fund, None::<Address>).into_val(&w.env);
    w.as_parent(&k, &w.account(&k), "set_agent", args, || w.vault.set_agent(&fund, &None));
    assert_eq!(w.trade(fund, Cash, Stocks, 600), no(E::NoAgent));
}

#[test]
fn trades_must_make_sense() {
    let w = World::new();
    let fund = w.open(&key(1), 5, false);
    w.deposit(fund, 1_000);
    let stranger = Address::generate(&w.env);
    assert_eq!(w.trade_on(&stranger, fund, Cash, Stocks, 600), no(E::UnknownMarket));
    assert_eq!(w.trade(fund, Cash, Cash, 600), no(E::SameAsset));
    assert_eq!(w.trade(fund, Cash, Stocks, 0), no(E::BadAmount));
    assert_eq!(w.trade(fund, Cash, Stocks, -600), no(E::BadAmount));
    assert_eq!(w.trade(fund, Cash, Stocks, 1_001), no(E::NotEnough));
    assert_eq!(w.trade(99, Cash, Stocks, 1), no(E::UnknownFund));
}

#[test]
fn a_trade_cannot_leave_the_plan() {
    let w = World::new();
    let fund = w.open(&key(1), 5, false);
    w.deposit(fund, 1_000);
    assert_eq!(w.trade(fund, Cash, Stocks, 810), no(E::OutsidePlan), "above the maximum");
    assert_eq!(w.trade(fund, Cash, Stocks, 600), Ok(()));
    assert_eq!(w.trade(fund, Stocks, Cash, 250), no(E::OutsidePlan), "below the minimum");
    assert_eq!(w.trade(fund, Cash, Gold, 210), no(E::OutsidePlan));
}

#[test]
fn a_mix_the_market_pushed_out_can_only_move_back() {
    let w = World::new();
    let fund = w.open(&key(1), 5, false);
    w.deposit(fund, 1_000);
    w.trade(fund, Cash, Stocks, 750).unwrap();
    // Stocks triple: about 90% of the fund, over the 80% maximum.
    w.quote([1, 300, 1, 4_000]);
    assert_eq!(w.trade(fund, Cash, Stocks, 10), no(E::OutsidePlan), "further out");
    assert_eq!(w.trade(fund, Stocks, Cash, 10), Ok(()), "part of the way back");
    assert_eq!(w.trade(fund, Stocks, Cash, 1_400), no(E::OutsidePlan), "out the other side");
    assert_eq!(w.trade(fund, Stocks, Cash, 500), Ok(()));
}

#[test]
fn two_assets_too_high_do_not_block_each_other() {
    let w = World::new();
    let k = key(1);
    let fund = w.open(&k, 5, false);
    w.deposit(fund, 1_000);
    w.trade(fund, Cash, Stocks, 750).unwrap();
    w.trade(fund, Cash, Gold, 190).unwrap();
    let mut plan = w.plan(w.vault.fund(&fund).unlock);
    let mut calmer = plan.stages.get_unchecked(0);
    calmer.stocks = World::range(0, 40);
    calmer.gold = World::range(0, 10);
    plan.stages = vec![&w.env, calmer];
    w.set_plan(&k, fund, &plan).unwrap();
    assert_eq!(w.trade(fund, Stocks, Cash, 400), Ok(()));
    assert_eq!(w.trade(fund, Gold, Cash, 100), Ok(()));
}

#[test]
fn each_stage_starts_exactly_when_the_last_one_ends() {
    let w = World::new();
    let k = key(1);
    let fund = w.open(&k, 2, false);
    let (created, unlock) = (w.now(), w.vault.fund(&fund).unlock);
    let first = w.plan(created + YEAR).stages.get_unchecked(0);
    let second = Stage { until: unlock, stocks: World::range(0, 10), ..first.clone() };
    let plan = Plan { stages: vec![&w.env, first, second], loss_cap: 20_000 };
    w.set_plan(&k, fund, &plan).unwrap();
    w.deposit(fund, 1_000);

    w.wait(YEAR - 1);
    w.quote([1, 100, 1, 4_000]);
    assert_eq!(w.trade(fund, Cash, Stocks, 500), Ok(()));
    w.wait(1);
    assert_eq!(w.trade(fund, Cash, Stocks, 1), no(E::OutsidePlan));
    assert_eq!(w.trade(fund, Stocks, Cash, 450), Ok(()));
    w.wait(YEAR);
    w.quote([1, 100, 1, 4_000]);
    assert_eq!(w.trade(fund, Stocks, Cash, 1), no(E::PlanEnded));
}

#[test]
fn an_unfair_price_is_refused_whatever_the_market_says() {
    let w = World::new();
    let fund = w.open(&key(1), 5, false);
    w.deposit(fund, 1_000);
    assert_eq!(w.trade_on(&w.unfair, fund, Cash, Stocks, 600), no(E::BadPrice));
    assert_eq!(w.trade_on(&w.thief, fund, Cash, Stocks, 600), no(E::BadPrice));
    assert_eq!(w.trade_on(&w.grabber, fund, Cash, Stocks, 600), Err(REFUSED));
    assert_eq!(w.trade_on(&w.costly, fund, Cash, Stocks, 600), Ok(()), "0.9% is allowed");
    let min_out = 10 * DOLLAR;
    let result = w.trade_units(&w.fair, fund, Cash, Bills, 5 * DOLLAR, min_out);
    assert_eq!(result, no(E::BadPrice), "less than the agent asked for");
}

#[test]
fn dust_trades_cannot_round_value_away() {
    let w = World::new();
    let fund = w.open(&key(1), 5, false);
    w.deposit(fund, 1_000);
    w.trade(fund, Cash, Stocks, 600).unwrap();
    // One unit of cash buys no stock at all; a few buy much less than they are worth.
    for amount in [1, 7, 99, 150] {
        let result = w.trade_units(&w.fair, fund, Cash, Stocks, amount, 0);
        assert_eq!(result, no(E::BadPrice), "{amount}");
    }
}

#[test]
fn an_old_or_missing_price_stops_trading() {
    let w = World::new();
    let fund = w.open(&key(1), 5, false);
    w.deposit(fund, 1_000);
    w.wait(900);
    assert_eq!(w.trade(fund, Cash, Stocks, 500), Ok(()));
    w.wait(1);
    assert_eq!(w.trade(fund, Cash, Stocks, 1), no(E::StalePrice));
    w.quote([1, 100, 1, 4_000]);
    // Gold is not part of the trade, but the fund's mix cannot be judged without it.
    w.prices.set(&Gold, &0, &w.now());
    assert_eq!(w.trade(fund, Cash, Stocks, 1), no(E::StalePrice));
}

// The loss cap

/// Swaps back and forth on the costly market until refused.
fn churn(w: &World, fund: u64) -> u32 {
    let mut trades = 0;
    loop {
        let stocks = w.vault.fund(&fund).units.get_unchecked(Stocks as u32) * 100;
        let heavy = stocks * 100 / w.value(fund) > 60;
        let (sell, buy) = if heavy { (Stocks, Cash) } else { (Cash, Stocks) };
        match w.trade_on(&w.costly, fund, sell, buy, 300) {
            Ok(()) => trades += 1,
            Err(error) => {
                assert_eq!(error, E::LossCap as u32);
                return trades;
            }
        }
    }
}

#[test]
fn churning_stops_at_the_cap() {
    let w = World::new();
    let fund = w.open(&key(1), 5, false);
    w.deposit(fund, 1_000);
    w.trade(fund, Cash, Stocks, 780).unwrap();
    let before = w.value(fund);
    assert!(churn(&w, fund) > 3);
    assert!(w.vault.loss_used(&fund) <= 20_000);
    assert!(w.value(fund) * 100 >= before * 98);
}

#[test]
fn a_burglar_contract_runs_into_the_same_cap() {
    let w = World::new();
    let fund = w.open(&key(1), 5, false);
    w.deposit(fund, 1_000);
    w.trade(fund, Cash, Stocks, 780).unwrap();
    let before = w.value(fund);

    let burglar = BurglarClient::new(&w.env, &w.env.register(Burglar, ()));
    let vault = &w.vault.address;
    let (shares, dollars) = (3 * DOLLAR, 290 * DOLLAR);
    let trades = burglar
        .mock_all_auths()
        .churn(&w.agent, vault, &fund, &w.costly, &Stocks, &Cash, &shares, &dollars, &50);
    w.env.set_auths(&[]);
    assert!((3..50).contains(&trades));
    assert!(w.vault.loss_used(&fund) <= 20_000);
    assert!(w.value(fund) * 100 >= before * 98);
}

#[test]
fn a_loss_counts_for_a_full_year_and_never_less() {
    let w = World::new();
    let fund = w.open(&key(1), 5, false);
    w.deposit(fund, 1_000);
    w.trade(fund, Cash, Stocks, 780).unwrap();
    // Start at the last second of a month, when a bucket is at its shortest-lived.
    let month = YEAR / 12;
    w.wait(month - 1 - w.now() % month);
    w.quote([1, 100, 1, 4_000]);
    churn(&w, fund);
    let used = w.vault.loss_used(&fund);

    w.wait(YEAR);
    assert_eq!(w.vault.loss_used(&fund), used, "one year on, it still counts");
    w.wait(1);
    assert_eq!(w.vault.loss_used(&fund), 0);
    w.quote([1, 100, 1, 4_000]);
    assert!(churn(&w, fund) > 3);
}

#[test]
fn new_money_makes_no_room_for_more_losses() {
    let w = World::new();
    let fund = w.open(&key(1), 5, false);
    w.deposit(fund, 100);
    w.trade(fund, Cash, Stocks, 78).unwrap();
    while w.trade_on(&w.costly, fund, Stocks, Cash, 30).is_ok() {
        if w.trade_on(&w.costly, fund, Cash, Stocks, 30).is_err() {
            break;
        }
    }
    let used = w.vault.loss_used(&fund);
    w.deposit(fund, 9_000);
    assert_eq!(w.vault.loss_used(&fund), used);
}

#[test]
fn a_demo_year_is_a_minute_and_an_ordinary_one_is_not() {
    let w = World::new();
    let (demo, real) = (w.open(&key(1), 5, true), w.open(&key(2), 5, false));
    for fund in [demo, real] {
        w.deposit(fund, 1_000);
        w.trade(fund, Cash, Stocks, 780).unwrap();
        churn(&w, fund);
    }
    w.wait(DEMO_YEAR + DEMO_YEAR / 12);
    assert_eq!(w.vault.loss_used(&demo), 0);
    assert!(w.vault.loss_used(&real) > 0);
}

// Taking money out

#[test]
fn only_the_parent_key_can_withdraw_and_only_after_the_date() {
    let w = World::new();
    let k = key(1);
    let fund = w.open(&k, 1, false);
    let home = Address::generate(&w.env);
    w.deposit(fund, 1_000);
    w.trade(fund, Cash, Stocks, 600).unwrap();

    w.wait(YEAR - 1);
    assert_eq!(w.withdraw(&k, fund, &home), no(E::Locked));
    w.wait(1);
    assert_eq!(w.withdraw(&key(2), fund, &home), Err(REFUSED), "another ML-DSA key");
    for thief in [&w.agent, &w.giver] {
        use soroban_sdk::testutils::{MockAuth, MockAuthInvoke};
        let args = (fund, thief).into_val(&w.env);
        let contract = &w.vault.address;
        let invoke = MockAuthInvoke { contract, fn_name: "withdraw", args, sub_invokes: &[] };
        let auths = [MockAuth { address: thief, invoke: &invoke }];
        let result = w.vault.mock_auths(&auths).try_withdraw(&fund, thief);
        w.env.set_auths(&[]);
        assert_eq!(code(result), Err(REFUSED));
    }

    assert_eq!(w.withdraw(&k, fund, &home), Ok(()));
    assert_eq!(w.tokens[0].balance(&home), 400 * DOLLAR);
    assert_eq!(w.tokens[1].balance(&home), 6 * DOLLAR * 999 / 1_000);
    assert_eq!(w.value(fund), 0);
}

#[test]
fn withdrawing_needs_no_price_and_touches_no_other_fund() {
    let w = World::new();
    let k = key(1);
    let (mine, theirs) = (w.open(&k, 1, false), w.open(&key(2), 1, false));
    let home = Address::generate(&w.env);
    w.deposit(mine, 100);
    w.deposit(theirs, 900);
    w.wait(YEAR);
    w.prices.set(&Stocks, &0, &0);

    assert_eq!(w.withdraw(&k, theirs, &home), Err(REFUSED));
    assert_eq!(w.withdraw(&k, mine, &home), Ok(()));
    assert_eq!(w.withdraw(&k, mine, &home), Ok(()), "a second time moves nothing");
    assert_eq!(w.tokens[0].balance(&home), 100 * DOLLAR);
    assert_eq!(w.vault.fund(&theirs).units.get_unchecked(0), 900 * DOLLAR);
}

#[test]
fn only_the_parent_changes_the_plan() {
    let w = World::new();
    let fund = w.open(&key(1), 1, false);
    let plan = w.plan(w.vault.fund(&fund).unlock);
    assert_eq!(w.set_plan(&key(2), fund, &plan), Err(REFUSED));
    assert_eq!(code(w.vault.try_set_plan(&fund, &plan)), Err(REFUSED));
}

// A second guardian

#[test]
fn either_guardian_alone_can_do_everything_the_parent_can() {
    let w = World::new();
    let (parent, second, home) = (key(1), key(2), Address::generate(&w.env));
    let fund = w.open(&parent, 1, false);
    let account = w.owner(fund).address;
    w.deposit(fund, 100);
    assert_eq!(w.set_keys(&second, fund, &second, None), Err(REFUSED), "not a guardian yet");
    assert_eq!(w.set_keys(&parent, fund, &parent, Some(&second)), Ok(()));

    for guardian in [&parent, &second] {
        assert_eq!(w.set_plan(guardian, fund, &w.plan(w.vault.fund(&fund).unlock)), Ok(()));
        let args = (fund, Option::<Address>::None).into_val(&w.env);
        let pause = || code(w.vault.try_set_agent(&fund, &None));
        assert_eq!(w.as_parent(guardian, &account, "set_agent", args, pause), Ok(()));
        assert_eq!(w.withdraw(guardian, fund, &home), no(E::Locked));
    }
    w.wait(YEAR);
    assert_eq!(w.withdraw(&second, fund, &home), Ok(()));
    assert_eq!(w.tokens[0].balance(&home), 100 * DOLLAR);
}

#[test]
fn a_guardian_can_replace_a_lost_key_and_the_lost_one_opens_nothing() {
    let w = World::new();
    let (lost, second, new) = (key(1), key(2), key(3));
    let (fund, home) = (w.open(&lost, 1, false), Address::generate(&w.env));
    w.set_keys(&lost, fund, &lost, Some(&second)).unwrap();
    w.set_keys(&second, fund, &new, Some(&second)).unwrap();
    w.wait(YEAR);

    assert_eq!(w.withdraw(&lost, fund, &home), Err(REFUSED));
    assert_eq!(w.set_keys(&lost, fund, &lost, None), Err(REFUSED), "cannot let itself back in");
    assert_eq!(w.withdraw(&new, fund, &home), Ok(()));
}

#[test]
fn an_account_keeps_its_address_and_answers_to_the_keys_it_has_now() {
    let w = World::new();
    let (first, second) = (key(1), key(2));
    let fund = w.open(&first, 1, false);
    let owner = w.owner(fund);
    w.set_keys(&first, fund, &second, None).unwrap();

    // The address still comes from the first key, which no longer has a say there.
    assert_eq!(owner.address, w.account(&first));
    let (unlock, first_public) = (w.now() + YEAR, public(&w.env, &first));
    let plan = w.plan(unlock);
    let args = (&first_public, &w.agent, unlock, false, &plan).into_val(&w.env);
    let open = |by| {
        w.as_parent(by, &owner.address, "create_fund", Vec::clone(&args), || {
            code(w.vault.try_create_fund(&first_public, &w.agent, &unlock, &false, &plan))
        })
    };
    assert_eq!(open(&first), Err(REFUSED));
    assert_eq!(open(&second), Ok(()));
}
