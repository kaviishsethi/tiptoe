//! Random sequences of everything anyone can do, checked after every step.

mod common;

use common::{code, key, World, START};
use soroban_sdk::{testutils::Address as _, vec, Address};
use tiptoe_interfaces::{Asset, UNIT};
use tiptoe_vault::{Plan, Stage, VaultError as E, DEMO_YEAR};

const SEQUENCES: u64 = 500;
const STEPS: u32 = 80;
const WHOLE: i128 = 1_000_000;

/// How often each error number came up.
type Refusals = std::collections::BTreeMap<u32, u64>;

/// xorshift64*, seeded per sequence so that a failure names the one to replay.
struct Random(u64);

impl Random {
    fn below(&mut self, limit: u64) -> u64 {
        self.0 ^= self.0 >> 12;
        self.0 ^= self.0 << 25;
        self.0 ^= self.0 >> 27;
        self.0.wrapping_mul(0x2545_F491_4F6C_DD1D) % limit
    }

    fn pick<T: Clone>(&mut self, items: &[T]) -> T {
        items[self.below(items.len() as u64) as usize].clone()
    }

    fn plan(&mut self, w: &World, unlock: u64) -> Plan {
        let mut range = |top: u64| {
            let min = self.below(top);
            World::range(min as u32, (min + self.below(60)).min(100) as u32)
        };
        let middle = Stage {
            until: START + (unlock - START) / 2,
            stocks: range(60),
            bills: range(20),
            gold: range(20),
        };
        let last = Stage { until: unlock, stocks: range(30), bills: range(50), gold: range(20) };
        let loss_cap = 1_000 + self.below(15_001) as u32;
        Plan { stages: vec![&w.env, middle, last], loss_cap }
    }
}

/// How far a share of the fund is outside its range, worked out in floating point
/// and separately from the contract.
fn distances(w: &World, fund: u64, stage: &Stage) -> [f64; 3] {
    let units = w.vault.fund(&fund).units;
    let total = w.value(fund) as f64;
    let ranges = [&stage.stocks, &stage.bills, &stage.gold];
    [1, 2, 3].map(|i| {
        let price = w.prices.quote(&Asset::ALL[i]).price;
        let share = (units.get_unchecked(i as u32) * price / UNIT) as f64 / total;
        let range = ranges[i - 1];
        let (min, max) = (range.min as f64 / 1e6, range.max as f64 / 1e6);
        (min - share).max(share - max).max(0.0)
    })
}

#[test]
fn nothing_anyone_does_breaks_the_promise() {
    let workers = std::thread::available_parallelism().map_or(4, |n| n.get() as u64);
    let totals = std::thread::scope(|scope| {
        let seeds = |worker| (1..=SEQUENCES).filter(move |seed| seed % workers == worker);
        let running: std::vec::Vec<_> = (0..workers)
            .map(|worker| scope.spawn(move || seeds(worker).map(run).collect::<std::vec::Vec<_>>()))
            .collect();
        running.into_iter().flat_map(|w| w.join().unwrap()).collect::<std::vec::Vec<_>>()
    });
    let trades: u64 = totals.iter().map(|(done, _)| done).sum();
    let mut refused = Refusals::new();
    for (error, count) in totals.iter().flat_map(|(_, seen)| seen) {
        *refused.entry(*error).or_default() += count;
    }
    println!("{SEQUENCES} sequences of {STEPS} steps: {trades} trades made, refused {refused:?}");
    // Guards against a test that passes because nothing ever happens.
    assert!(trades > 4 * SEQUENCES);
    for rule in [E::BadPrice, E::OutsidePlan, E::LossCap] {
        assert!(refused.get(&(rule as u32)).is_some_and(|n| *n > 100), "{rule:?} hardly tested");
    }
}

fn run(seed: u64) -> (u64, Refusals) {
    let mut random = Random(seed.wrapping_mul(0x9E37_79B9_7F4A_7C15));
    let w = World::new();
    let keys = [key(1), key(2)];
    let unlock = START + 20 * DEMO_YEAR;
    let funds = [0, 1].map(|i| {
        let plan = random.plan(&w, unlock);
        w.open_with(&keys[i], unlock, true, plan)
    });
    funds.iter().for_each(|fund| w.deposit(*fund, 1_000));
    let home = Address::generate(&w.env);
    let markets =
        [&w.fair, &w.fair, &w.costly, &w.costly, &w.costly, &w.unfair, &w.thief, &w.grabber];
    let mut prices = [1, 100, 1, 4_000];
    // Every loss the agent caused, as (time, share), for each fund.
    let mut losses: [std::vec::Vec<(u64, f64)>; 2] = Default::default();
    let mut done = 0;
    let mut seen = Refusals::new();

    for step in 0..STEPS {
        let at = format!("sequence {seed}, step {step}");
        let i = random.below(2) as usize;
        let (fund, other) = (funds[i], funds[1 - i]);
        let open = w.now() < unlock;

        match random.below(16) {
            0..=1 if open => w.deposit(fund, 1 + random.below(300) as i128),
            2 => w.wait(random.below(DEMO_YEAR)),
            3 => {
                for price in &mut prices[1..] {
                    *price = (*price * (70 + random.below(70) as i128) / 100).max(1);
                }
            }
            4 => {
                let plan = random.plan(&w, unlock);
                w.set_plan(&keys[i], fund, &plan).unwrap();
            }
            5 => {
                // Locked until the date, and always refused for the other key.
                assert!(w.withdraw(&keys[1 - i], fund, &home).is_err(), "{at}");
                if random.below(4) == 0 {
                    assert_eq!(w.withdraw(&keys[i], fund, &home).is_ok(), !open, "{at}");
                }
            }
            6 => {
                // The agent's signature on everything it could try, except trading.
                let agent = &w.agent;
                let vault = w.vault.mock_auths(&[]);
                assert!(code(vault.try_withdraw(&fund, agent)).is_err());
                assert!(code(vault.try_set_agent(&fund, &Some(agent.clone()))).is_err());
            }
            _ => {
                w.quote(prices);
                let before = (w.value(fund), w.value(other));
                let state = w.vault.fund(&fund);
                let now = w.now();
                let stage = state.plan.stages.iter().find(|s| now < s.until);
                let far = stage.as_ref().map(|s| distances(&w, fund, s));

                // Mostly trades that could work, with some nonsense mixed in.
                let held = |asset: Asset| state.units.get_unchecked(asset as u32);
                let mut sell = random.pick(&Asset::ALL);
                for _ in 0..random.below(8) {
                    if held(sell) == 0 {
                        sell = random.pick(&Asset::ALL);
                    }
                }
                let mut buy = random.pick(&Asset::ALL);
                if buy == sell && random.below(8) > 0 {
                    buy = Asset::ALL[(sell as usize + 1) % 4];
                }
                let amount = match random.below(16) {
                    0 => random.below(200) as i128,
                    1 => held(sell) + 1,
                    _ => held(sell) * random.below(101) as i128 / 100,
                };
                let market = random.pick(&markets);
                let result = w.trade_units(market, fund, sell, buy, amount, 0);
                let after = (w.value(fund), w.value(other));
                assert_eq!(before.1, after.1, "{at}: another fund changed");

                if let Err(error) = result {
                    *seen.entry(error).or_default() += 1;
                    assert_eq!(before.0, after.0, "{at}: a refused trade changed the fund");
                } else {
                    done += 1;
                    let stage = stage.expect("traded with no plan in force");
                    let lost = 1.0 - after.0 as f64 / before.0 as f64;
                    losses[i].push((now, lost.max(0.0)));
                    let year: f64 = losses[i]
                        .iter()
                        .filter(|(time, _)| time + DEMO_YEAR >= now)
                        .map(|(_, share)| share)
                        .sum();
                    let cap = state.plan.loss_cap as f64 / WHOLE as f64;
                    assert!(year <= cap + 1e-9, "{at}: lost {year}, cap {cap}");

                    let (was, is) = (far.unwrap(), distances(&w, fund, &stage));
                    for (was, is) in was.into_iter().zip(is) {
                        // An asset the trade did not touch can drift by the trade's own
                        // cost, because the total it is a share of shrank by that much.
                        assert!(is <= was + lost.max(0.0) + 1e-6, "{at}: left the plan");
                        assert!(was > 0.0 || is < 1e-6, "{at}: left the plan");
                    }
                }
            }
        }
        w.quote(prices);

        if w.now() < unlock {
            assert!(w.tokens.iter().all(|t| t.balance(&home) == 0), "{at}: money left early");
        }
        for (asset, token) in w.tokens.iter().enumerate() {
            assert_eq!(token.balance(&w.agent), 0, "{at}: the agent got money");
            let owed: i128 =
                funds.iter().map(|f| w.vault.fund(f).units.get_unchecked(asset as u32)).sum();
            assert!(owed <= token.balance(&w.vault.address), "{at}: the vault is short");
        }
    }
    (done, seen)
}
