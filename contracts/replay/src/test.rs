use soroban_sdk::{testutils::Ledger, vec, Env};
use tiptoe_interfaces::{Asset, PriceFeedClient, UNIT};

use crate::{Replay, ReplayArgs, ReplayClient, Returns, YEAR};

/// 2008, 2009 and 2010, as in packages/sdk/src/history.ts.
fn three_years(env: &Env) -> soroban_sdk::Vec<Returns> {
    vec![
        env,
        Returns { stocks: -3655, bills: 140, gold: 432 },
        Returns { stocks: 2594, bills: 14, gold: 2503 },
        Returns { stocks: 1482, bills: 13, gold: 2974 },
    ]
}

fn setup(env: &Env, phase: u64) -> (ReplayClient<'_>, PriceFeedClient<'_>) {
    let id = env.register(Replay, ReplayArgs::__constructor(&2008, &phase, &three_years(env)));
    (ReplayClient::new(env, &id), PriceFeedClient::new(env, &id))
}

fn at(env: &Env, feed: &PriceFeedClient, asset: Asset, time: u64) -> i128 {
    env.ledger().set_timestamp(time);
    feed.quote(&asset).price
}

#[test]
fn each_minute_ends_where_that_year_did() {
    let env = Env::default();
    let (replay, feed) = setup(&env, 0);
    // The replay is three minutes long, and 3,600 is a whole number of them.
    let start = 3_600;
    assert_eq!(at(&env, &feed, Asset::Stocks, start), UNIT);
    assert_eq!(replay.year(), 2008);
    assert_eq!(at(&env, &feed, Asset::Stocks, start + YEAR), 6_345_000);
    assert_eq!(replay.year(), 2009);
    assert_eq!(at(&env, &feed, Asset::Stocks, start + 2 * YEAR), 6_345_000 * 12_594 / 10_000);
    assert_eq!(at(&env, &feed, Asset::Bills, start + YEAR), 10_140_000);
    assert_eq!(at(&env, &feed, Asset::Gold, start + YEAR), 10_432_000);
    assert_eq!(replay.returns(), three_years(&env));
}

#[test]
fn a_price_moves_in_a_straight_line_through_its_year() {
    let env = Env::default();
    let (_, feed) = setup(&env, 0);
    assert_eq!(at(&env, &feed, Asset::Stocks, 3_600 + YEAR / 2), UNIT - 3_655_000 / 2);
    assert_eq!(at(&env, &feed, Asset::Stocks, 3_600 + YEAR / 4), UNIT - 3_655_000 / 4);
}

#[test]
fn it_starts_over_at_one_dollar_after_the_last_year() {
    let env = Env::default();
    let (replay, feed) = setup(&env, 0);
    assert!(at(&env, &feed, Asset::Gold, 3_600 + 3 * YEAR - 1) > 16 * UNIT / 10);
    assert_eq!(at(&env, &feed, Asset::Gold, 3_600 + 3 * YEAR), UNIT);
    assert_eq!(replay.year(), 2008);
}

#[test]
fn a_phase_moves_the_whole_replay_along() {
    let env = Env::default();
    let (replay, feed) = setup(&env, YEAR);
    assert_eq!(at(&env, &feed, Asset::Stocks, 3_600), 6_345_000);
    assert_eq!(replay.year(), 2009);
}

#[test]
fn cash_is_a_dollar_and_nothing_claims_to_be_live() {
    let env = Env::default();
    let (_, feed) = setup(&env, 0);
    env.ledger().set_timestamp(3_700);
    for asset in Asset::ALL {
        let quote = feed.quote(&asset);
        assert!(!quote.live);
        assert_eq!(quote.time, 3_700);
    }
    assert_eq!(feed.quote(&Asset::Cash).price, UNIT);
}
