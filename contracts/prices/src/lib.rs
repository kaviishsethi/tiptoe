//! One place to read a price for every asset.
//!
//! Gold is guarded: Reflector and Chainlink must both have a current price and roughly
//! agree, or there is no quote.
//!
//! No oracle on testnet carries a stock fund or treasury bills (Reflector, Chainlink,
//! RedStone and DIA, checked 25 December 2026). So one account, the poster, writes down what
//! it reads off chain: the price of a tokenized S&P 500 fund, and what the US Treasury says
//! its 13-week bills earn. Whoever holds the poster's key decides those two prices, and it
//! can do nothing else. Nobody holds any other key to this contract.
#![no_std]

use soroban_sdk::{
    contract, contractclient, contracterror, contractimpl, contracttype, panic_with_error,
    symbol_short, Address, BytesN, Env, Symbol, I256,
};
use tiptoe_interfaces::{Asset, PriceFeed, Quote, UNIT};

/// The most the poster may say bills earn in a year: 20%. Three-month bills have not paid
/// more than about 17%, in 1981, so anything higher is a mistake.
const MAX_BILLS_YEARLY: i128 = UNIT / 5;
const YEAR: i128 = 31_557_600;

/// Reflector closes a round every 5 minutes (its `resolution`), so this is three rounds.
const REFLECTOR_MAX_AGE: u64 = 900;

/// Chainlink posts when gold moves 0.1%, and otherwise once every 86,355 seconds (its
/// published heartbeat), so an old post still stands until the next is overdue. This is
/// that heartbeat plus an hour. From 17 September to 24 December 2026 the longest wait
/// was 86,371 seconds.
const CHAINLINK_MAX_AGE: u64 = 90_000;

/// How far the higher gold price may be above the lower, in percent. Reflector stamps a
/// round every 5 minutes, but on testnet its gold price only changes every one to three
/// days, so the two drift apart by as much as gold moves in between: up to 3.2% in the week
/// to 25 December 2026. Beyond 5%, one of them is more likely broken than late.
const MAX_GAP_PERCENT: i128 = 5;

/// Chainlink's id for "XAUM Reference Rate": dollars for one XAUm, a token backed by one
/// troy ounce of gold. Its price follows gold's, and stands still when gold's market shuts.
const CHAINLINK_GOLD: [u8; 32] = [
    0x01, 0x97, 0xaa, 0xbf, 0x9c, 0x00, 0x03, 0x32, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0,
    0, 0, 0, 0, 0, 0, 0, 0,
];

/// Chainlink stores this feed with 18 decimals and refuses to serve it with fewer.
const CHAINLINK_DECIMALS: u32 = 18;

/// The part of SEP-40, which Reflector follows, used here.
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

#[contractclient(name = "ReflectorClient")]
pub trait Reflector {
    fn decimals(env: Env) -> u32;
    fn lastprice(env: Env, asset: FeedAsset) -> Option<PriceData>;
}

/// The part of Chainlink's Data Feeds proxy used here. One proxy serves every feed.
#[contracttype]
#[derive(Clone)]
pub struct Round {
    pub round_id: u64,
    pub answer: I256,
    pub timestamp: u64,
}

#[contractclient(name = "ChainlinkClient")]
pub trait Chainlink {
    /// Fails when it has no price.
    fn latest_round(env: Env, data_id: BytesN<32>, decimals: u32) -> Round;
}

/// Numbered from 101 so that nobody reading a failed trade takes one for a `VaultError`.
#[contracterror]
#[derive(Clone, Copy, Debug, Eq, PartialEq)]
#[repr(u32)]
pub enum PriceError {
    /// A gold feed has no price, or not one above zero. Or nothing has been posted yet.
    NoPrice = 101,
    /// A gold feed's price is older than that feed ever lets it get, or from the future.
    StalePrice = 102,
    /// The gold feeds are too far apart to believe either.
    PricesDisagree = 103,
    /// The poster sent a stock price of zero or less, or a bill rate outside 0% to 20%.
    BadPost = 104,
}

/// What the poster last wrote down.
#[contracttype]
#[derive(Clone, Debug, Eq, PartialEq)]
pub struct Posted {
    /// Dollars for one share of the stock fund.
    pub stocks: i128,
    /// Dollars for one bill token at `time`. It started at $1 and grows with the rates posted since.
    pub bills: i128,
    /// What bills earn in a year from `time` on, as a share of `UNIT`.
    pub bills_yearly: i128,
    pub time: u64,
}

#[contracttype]
enum Key {
    Reflector,
    Chainlink,
    Poster,
    Posted,
}

#[contract]
pub struct Prices;

#[contractimpl]
impl Prices {
    pub fn __constructor(env: Env, reflector: Address, chainlink: Address, poster: Address) {
        env.storage().instance().set(&Key::Reflector, &reflector);
        env.storage().instance().set(&Key::Chainlink, &chainlink);
        env.storage().instance().set(&Key::Poster, &poster);
    }

    /// The poster writes down the stock fund's price and the bill rate as they are now.
    /// What bills earned at the old rate up to this moment is kept.
    pub fn post(env: Env, stocks: i128, bills_yearly: i128) {
        let poster: Address = env.storage().instance().get(&Key::Poster).unwrap();
        poster.require_auth();
        if stocks <= 0 || !(0..=MAX_BILLS_YEARLY).contains(&bills_yearly) {
            panic_with_error!(env, PriceError::BadPost);
        }
        let time = env.ledger().timestamp();
        let bills = Self::posted(env.clone()).map_or(UNIT, |last| bills(&last, time));
        env.storage().instance().set(&Key::Posted, &Posted { stocks, bills, bills_yearly, time });
    }

    /// The last post, for anyone who wants to check it against its sources.
    pub fn posted(env: Env) -> Option<Posted> {
        env.storage().instance().get(&Key::Posted)
    }

    pub fn poster(env: Env) -> Address {
        env.storage().instance().get(&Key::Poster).unwrap()
    }
}

#[contractimpl]
impl PriceFeed for Prices {
    fn quote(env: Env, asset: Asset) -> Quote {
        let now = env.ledger().timestamp();
        // A posted price carries the time of its post, so a vault that wants a fresh price
        // stops trading when the poster goes quiet.
        let posted = || {
            Self::posted(env.clone()).unwrap_or_else(|| panic_with_error!(env, PriceError::NoPrice))
        };
        match asset {
            // A test dollar is a dollar by definition, not by any market.
            Asset::Cash => Quote { price: UNIT, time: now, live: false },
            Asset::Stocks => {
                let Posted { stocks, time, .. } = posted();
                Quote { price: stocks, time, live: true }
            }
            Asset::Bills => {
                let last = posted();
                Quote { price: bills(&last, now), time: last.time, live: true }
            }
            Asset::Gold => gold(&env, now).unwrap_or_else(|error| panic_with_error!(env, error)),
        }
    }
}

/// What a bill token is worth at `now`: its price when last posted, plus what it has earned
/// since at the rate posted then.
fn bills(last: &Posted, now: u64) -> i128 {
    let earned = last.bills * last.bills_yearly * (now - last.time) as i128 / (UNIT * YEAR);
    last.bills + earned
}

/// The middle of the two prices, so a wrong one that gets past the guard moves the quote
/// by about half the allowed gap at most.
///
/// The quote carries the time of Reflector's round. Reflector posts on a clock, so that is
/// the last moment both feeds stood behind their prices. Chainlink's own time says when gold
/// last moved, not when its price was last good.
fn gold(env: &Env, now: u64) -> Result<Quote, PriceError> {
    let (reflector, time) = reflector(env)?;
    let (chainlink, posted) = chainlink(env)?;
    let fresh = |time, max_age| now.checked_sub(time).is_some_and(|age| age <= max_age);
    if !fresh(time, REFLECTOR_MAX_AGE) || !fresh(posted, CHAINLINK_MAX_AGE) {
        return Err(PriceError::StalePrice);
    }
    let (low, high) = (reflector.min(chainlink), reflector.max(chainlink));
    if low <= 0 {
        return Err(PriceError::NoPrice);
    }
    if (high - low) * 100 > low * MAX_GAP_PERCENT {
        return Err(PriceError::PricesDisagree);
    }
    Ok(Quote { price: (low + high) / 2, time, live: true })
}

/// Reflector's gold price in our decimals, and when its round closed.
fn reflector(env: &Env) -> Result<(i128, u64), PriceError> {
    let feed = ReflectorClient::new(env, &env.storage().instance().get(&Key::Reflector).unwrap());
    let Ok(Ok(Some(last))) = feed.try_lastprice(&FeedAsset::Other(symbol_short!("XAU"))) else {
        return Err(PriceError::NoPrice);
    };
    Ok((to_unit(last.price, feed.decimals()), last.timestamp))
}

/// Chainlink's gold price in our decimals, and when it was observed.
fn chainlink(env: &Env) -> Result<(i128, u64), PriceError> {
    let feed = ChainlinkClient::new(env, &env.storage().instance().get(&Key::Chainlink).unwrap());
    let id = BytesN::from_array(env, &CHAINLINK_GOLD);
    let Ok(Ok(round)) = feed.try_latest_round(&id, &CHAINLINK_DECIMALS) else {
        return Err(PriceError::NoPrice);
    };
    let answer = round.answer.to_i128().ok_or(PriceError::NoPrice)?;
    Ok((to_unit(answer, CHAINLINK_DECIMALS), round.timestamp))
}

fn to_unit(price: i128, decimals: u32) -> i128 {
    price * UNIT / 10i128.pow(decimals)
}

#[cfg(test)]
mod test;
