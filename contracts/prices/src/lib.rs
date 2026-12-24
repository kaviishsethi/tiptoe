//! One place to read a price for every asset.
//!
//! Gold is live: Reflector's testnet foreign exchange feed (SEP-40). No testnet feed
//! we checked carries a stock index or a treasury bill fund, so those two are
//! simulated here, from the clock alone. Nobody holds a key that can set a price.
#![no_std]

use soroban_sdk::{
    contract, contractclient, contracterror, contractimpl, contracttype, panic_with_error,
    symbol_short, Address, Env, Symbol,
};
use tiptoe_interfaces::{Asset, PriceFeed, Quote, UNIT};

/// Simulated stocks swing between $95 and $105 and back every half hour, so that
/// a plan drifts out of balance often enough to watch. They go nowhere over time.
const STOCKS_LOW: i128 = 95 * UNIT;
const STOCKS_SWING: i128 = 10 * UNIT;
const HALF_SWING_SECONDS: u64 = 900;

/// Simulated bills start at $1 and earn 4% a year.
const BILLS_YEARLY: i128 = UNIT * 4 / 100;
const YEAR: i128 = 31_557_600;

/// The part of SEP-40 used here.
#[contracttype]
#[derive(Clone)]
pub enum FeedAsset {
    Stellar(Address),
    Other(Symbol),
}

#[contracttype]
#[derive(Clone)]
pub struct PriceData {
    pub price: i128,
    pub timestamp: u64,
}

#[contractclient(name = "FeedClient")]
pub trait Feed {
    fn decimals(env: Env) -> u32;
    fn lastprice(env: Env, asset: FeedAsset) -> Option<PriceData>;
}

#[contracterror]
#[derive(Clone, Copy, Debug, Eq, PartialEq)]
#[repr(u32)]
pub enum PriceError {
    NoPrice = 1,
}

#[contracttype]
enum Key {
    GoldFeed,
    Start,
}

#[contract]
pub struct Prices;

#[contractimpl]
impl Prices {
    pub fn __constructor(env: Env, gold_feed: Address) {
        env.storage().instance().set(&Key::GoldFeed, &gold_feed);
        env.storage().instance().set(&Key::Start, &env.ledger().timestamp());
    }
}

#[contractimpl]
impl PriceFeed for Prices {
    fn quote(env: Env, asset: Asset) -> Quote {
        let now = env.ledger().timestamp();
        let simulated = |price| Quote { price, time: now, live: false };
        match asset {
            Asset::Cash => simulated(UNIT),
            Asset::Stocks => {
                let at = now % (2 * HALF_SWING_SECONDS);
                let height = at.min(2 * HALF_SWING_SECONDS - at) as i128;
                simulated(STOCKS_LOW + STOCKS_SWING * height / HALF_SWING_SECONDS as i128)
            }
            Asset::Bills => {
                let start: u64 = env.storage().instance().get(&Key::Start).unwrap();
                simulated(UNIT + BILLS_YEARLY * (now - start) as i128 / YEAR)
            }
            Asset::Gold => gold(&env),
        }
    }
}

fn gold(env: &Env) -> Quote {
    let feed = FeedClient::new(env, &env.storage().instance().get(&Key::GoldFeed).unwrap());
    let Some(last) = feed.lastprice(&FeedAsset::Other(symbol_short!("XAU"))) else {
        panic_with_error!(env, PriceError::NoPrice)
    };
    let price = last.price * UNIT / 10i128.pow(feed.decimals());
    Quote { price, time: last.timestamp, live: true }
}

#[cfg(test)]
mod test;
