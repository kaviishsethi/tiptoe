//! What a thief who stole the agent's key might deploy: trades a fund back and forth as
//! fast as one transaction allows, to burn it away in trading costs. Tiptoe runs it
//! against demo funds, to show where the vault stops it.
#![no_std]
// A contract call has nowhere else to put what it needs to know.
#![allow(clippy::too_many_arguments)]

use soroban_sdk::{contract, contractclient, contractimpl, Address, Env};
use tiptoe_interfaces::Asset;

#[contractclient(name = "VaultClient")]
pub trait Vault {
    fn rebalance(
        env: Env,
        fund: u64,
        market: Address,
        sell: Asset,
        buy: Asset,
        amount: i128,
        min_out: i128,
    ) -> i128;
}

#[contract]
pub struct Burglar;

#[contractimpl]
impl Burglar {
    /// Trades `there` of one asset into another, then `back` again, `times` in all or
    /// until the vault refuses. Returns how many trades went through.
    pub fn churn(
        env: Env,
        thief: Address,
        vault: Address,
        fund: u64,
        market: Address,
        sell: Asset,
        buy: Asset,
        there: i128,
        back: i128,
        times: u32,
    ) -> u32 {
        // One signature covers every trade inside this call. It names their exact amounts,
        // so those cannot depend on a price that may move before the call runs.
        thief.require_auth();
        let vault = VaultClient::new(&env, &vault);
        for done in 0..times {
            let (sell, buy, amount) =
                if done % 2 == 0 { (sell, buy, there) } else { (buy, sell, back) };
            if !matches!(vault.try_rebalance(&fund, &market, &sell, &buy, &amount, &0), Ok(Ok(_))) {
                return done;
            }
        }
        times
    }
}
