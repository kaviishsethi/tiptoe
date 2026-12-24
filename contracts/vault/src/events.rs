//! A readable history. Nothing depends on it: every figure a fund shows is in storage.

use soroban_sdk::{contractevent, Address};
use tiptoe_interfaces::Asset;

#[contractevent]
pub struct Created {
    #[topic]
    pub fund: u64,
    pub parent: Address,
}

#[contractevent]
pub struct Deposit {
    #[topic]
    pub fund: u64,
    pub from: Address,
    pub amount: i128,
    pub monthly: bool,
}

/// A monthly gift was due but the giver was short.
#[contractevent]
pub struct Skipped {
    #[topic]
    pub fund: u64,
    pub from: Address,
    pub amount: i128,
}

#[contractevent]
pub struct MonthlyStarted {
    #[topic]
    pub fund: u64,
    pub index: u32,
    pub from: Address,
    pub amount: i128,
}

#[contractevent]
pub struct MonthlyStopped {
    #[topic]
    pub fund: u64,
    pub index: u32,
}

#[contractevent]
pub struct Rebalanced {
    #[topic]
    pub fund: u64,
    pub sell: Asset,
    pub buy: Asset,
    pub sold: i128,
    pub bought: i128,
    /// Test dollars lost to the trade itself.
    pub lost: i128,
}

#[contractevent]
pub struct PlanSet {
    #[topic]
    pub fund: u64,
}

#[contractevent]
pub struct AgentSet {
    #[topic]
    pub fund: u64,
    pub agent: Option<Address>,
}

#[contractevent]
pub struct Withdrawn {
    #[topic]
    pub fund: u64,
    pub to: Address,
}
