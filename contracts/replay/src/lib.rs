//! A TEST price feed for demo funds, where a minute stands for a year. It replays what
//! stocks, treasury bills and gold really returned in each calendar year, one year a
//! minute, and starts over after the last one.
//!
//! The yearly returns are given once, at deployment, and can be read back with
//! `returns`. Inside a year the price moves in a straight line, which the real ones did
//! not. Nobody holds a key that can set a price.
#![no_std]

use soroban_sdk::{contract, contractimpl, contracttype, Env, Vec};
use tiptoe_interfaces::{Asset, PriceFeed, Quote, UNIT};

/// Seconds a replayed year lasts: a demo fund's year, as in the vault.
pub const YEAR: u64 = 60;
/// Returns are in hundredths of a percent: 10,000 is the whole price.
const WHOLE: i128 = 10_000;

/// One calendar year: what each asset returned, in hundredths of a percent.
#[contracttype]
#[derive(Clone, Debug, Eq, PartialEq)]
pub struct Returns {
    pub stocks: i32,
    pub bills: i32,
    pub gold: i32,
}

#[contracttype]
enum Key {
    FirstYear,
    Phase,
    Returns,
    /// Each asset's price at the start of every year, and at the end of the last.
    Levels(Asset),
}

#[contract]
pub struct Replay;

#[contractimpl]
impl Replay {
    /// `phase` is how many seconds into the replay this feed is at Unix time 0. Two feeds
    /// half a replay apart mean one of them is always far from starting over.
    pub fn __constructor(env: Env, first_year: u32, phase: u64, returns: Vec<Returns>) {
        assert!(!returns.is_empty(), "no years to replay");
        let store = env.storage().instance();
        for (asset, pick) in [
            (Asset::Stocks, (|year| year.stocks) as fn(&Returns) -> i32),
            (Asset::Bills, |year| year.bills),
            (Asset::Gold, |year| year.gold),
        ] {
            // Every asset starts each replay at $1.
            let mut levels = Vec::from_array(&env, [UNIT]);
            for year in returns.iter() {
                levels.push_back(levels.last_unchecked() * (WHOLE + pick(&year) as i128) / WHOLE);
            }
            store.set(&Key::Levels(asset), &levels);
        }
        store.set(&Key::FirstYear, &first_year);
        store.set(&Key::Phase, &phase);
        store.set(&Key::Returns, &returns);
    }

    /// The years this feed replays, in order, as it was given them.
    pub fn returns(env: Env) -> Vec<Returns> {
        env.storage().instance().get(&Key::Returns).unwrap()
    }

    /// The calendar year being replayed now.
    pub fn year(env: Env) -> u32 {
        let first: u32 = env.storage().instance().get(&Key::FirstYear).unwrap();
        first + place(&env).0
    }
}

#[contractimpl]
impl PriceFeed for Replay {
    fn quote(env: Env, asset: Asset) -> Quote {
        let price = match asset {
            Asset::Cash => UNIT,
            _ => {
                let levels: Vec<i128> = env.storage().instance().get(&Key::Levels(asset)).unwrap();
                let (year, second) = place(&env);
                let (from, to) = (levels.get_unchecked(year), levels.get_unchecked(year + 1));
                from + (to - from) * second as i128 / YEAR as i128
            }
        };
        Quote { price, time: env.ledger().timestamp(), live: false }
    }
}

/// Which year of the replay it is, counted from 0, and how many seconds into it.
fn place(env: &Env) -> (u32, u64) {
    let store = env.storage().instance();
    let phase: u64 = store.get(&Key::Phase).unwrap();
    let years = store.get::<_, Vec<Returns>>(&Key::Returns).unwrap().len() as u64;
    let at = (env.ledger().timestamp() + phase) % (years * YEAR);
    ((at / YEAR) as u32, at % YEAR)
}

#[cfg(test)]
mod test;
