//! A TEST exchange. It fills any trade at the oracle price less a fixed spread and
//! mints the test tokens it pays out, so it never runs dry.
//!
//! The spread is fixed at deployment. Tiptoe deploys a fair one, a costly one and an
//! unfair one, so anyone can try a bad price without changing anybody else's.
#![no_std]

use soroban_sdk::{contract, contractclient, contractimpl, contracttype, Address, Env, Vec};
use tiptoe_interfaces::{Asset, Exchange, PriceFeedClient, UNIT};

/// Test dollars handed out by each faucet call.
pub const FAUCET_AMOUNT: i128 = 10_000 * UNIT;
const ONE: i128 = 1_000_000;

#[contractclient(name = "TestTokenClient")]
pub trait TestToken {
    fn mint(env: Env, minter: Address, to: Address, amount: i128);
    fn transfer(env: Env, from: Address, to: Address, amount: i128);
}

#[contracttype]
#[derive(Clone)]
pub struct Setup {
    pub prices: Address,
    /// In `Asset` order.
    pub tokens: Vec<Address>,
    /// Millionths taken from every trade.
    pub spread: u32,
}

#[contracttype]
enum Key {
    Setup,
}

#[contract]
pub struct Market;

#[contractimpl]
impl Market {
    pub fn __constructor(env: Env, prices: Address, tokens: Vec<Address>, spread: u32) {
        env.storage().instance().set(&Key::Setup, &Setup { prices, tokens, spread });
    }

    pub fn setup(env: Env) -> Setup {
        env.storage().instance().get(&Key::Setup).unwrap()
    }

    /// Gives anyone test dollars.
    pub fn faucet(env: Env, to: Address) {
        let cash = Self::setup(env.clone()).tokens.get_unchecked(Asset::Cash as u32);
        TestTokenClient::new(&env, &cash).mint(
            &env.current_contract_address(),
            &to,
            &FAUCET_AMOUNT,
        );
    }
}

#[contractimpl]
impl Exchange for Market {
    fn swap(env: Env, from: Address, sell: Address, buy: Address, amount: i128) {
        from.require_auth();
        let Setup { prices, tokens, spread } = Self::setup(env.clone());
        let feed = PriceFeedClient::new(&env, &prices);
        let price = |token: &Address| {
            let position = tokens.first_index_of(token).unwrap() as usize;
            feed.quote(&Asset::ALL[position]).price
        };
        let out = amount * price(&sell) * (ONE - spread as i128) / (price(&buy) * ONE);

        let market = env.current_contract_address();
        TestTokenClient::new(&env, &sell).transfer(&from, &market, &amount);
        TestTokenClient::new(&env, &buy).mint(&market, &from, &out);
    }
}

#[cfg(test)]
mod test;
