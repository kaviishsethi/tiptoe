//! What the vault needs from the outside world: a price and a place to trade.
//! Anything that implements these two traits can stand in for the test versions.
#![no_std]

use soroban_sdk::{contractclient, contracttype, Address, Env};

/// The only things a fund can hold. The number is the asset's position in every list.
#[contracttype]
#[derive(Clone, Copy, Debug, Eq, PartialEq)]
#[repr(u32)]
pub enum Asset {
    Cash = 0,
    Stocks = 1,
    Bills = 2,
    Gold = 3,
}

impl Asset {
    pub const ALL: [Asset; 4] = [Asset::Cash, Asset::Stocks, Asset::Bills, Asset::Gold];
}

/// Prices and token amounts all use 7 decimals.
pub const UNIT: i128 = 10_000_000;

#[contracttype]
#[derive(Clone, Debug, Eq, PartialEq)]
pub struct Quote {
    /// Test dollars for one whole token, 7 decimals.
    pub price: i128,
    /// When the source set this price, in Unix seconds.
    pub time: u64,
    /// False for a price we made up. Every screen must show the difference.
    pub live: bool,
}

#[contractclient(name = "PriceFeedClient")]
pub trait PriceFeed {
    fn quote(env: Env, asset: Asset) -> Quote;
}

#[contractclient(name = "ExchangeClient")]
pub trait Exchange {
    /// Takes `amount` of `sell` from `from` and pays it in `buy`.
    fn swap(env: Env, from: Address, sell: Address, buy: Address, amount: i128);
}
