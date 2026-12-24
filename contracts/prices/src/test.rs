use soroban_sdk::{contract, contractimpl, testutils::Ledger, Env};
use tiptoe_interfaces::{Asset, PriceFeedClient, UNIT};

use crate::{Feed, FeedAsset, PriceData, Prices, PricesArgs, YEAR};

/// Answers the way Reflector does: 14 decimals, stamped when the round closed.
#[contract]
struct Reflector;

#[contractimpl]
impl Feed for Reflector {
    fn decimals(_env: Env) -> u32 {
        14
    }

    fn lastprice(env: Env, asset: FeedAsset) -> Option<PriceData> {
        let FeedAsset::Other(symbol) = asset else { return None };
        assert_eq!(symbol, soroban_sdk::symbol_short!("XAU"));
        let price = env.storage().instance().get(&0)?;
        Some(PriceData { price, timestamp: 1_000 })
    }
}

fn setup(env: &Env) -> (soroban_sdk::Address, PriceFeedClient<'_>) {
    env.ledger().set_timestamp(1_200);
    let feed = env.register(Reflector, ());
    let prices = env.register(Prices, PricesArgs::__constructor(&feed));
    (feed, PriceFeedClient::new(env, &prices))
}

#[test]
fn gold_is_live_and_keeps_its_own_timestamp() {
    let env = Env::default();
    let (feed, prices) = setup(&env);
    assert!(prices.try_quote(&Asset::Gold).is_err(), "no price yet");

    // A real answer from Reflector's testnet feed on 23 December 2026: $3,570.66.
    env.as_contract(&feed, || env.storage().instance().set(&0, &357_066_296_420_971_513i128));
    let gold = prices.quote(&Asset::Gold);
    assert_eq!((gold.price, gold.time, gold.live), (35_706_629_642, 1_000, true));
}

#[test]
fn everything_else_says_it_is_simulated() {
    let env = Env::default();
    let (_, prices) = setup(&env);
    for asset in [Asset::Cash, Asset::Stocks, Asset::Bills] {
        let quote = prices.quote(&asset);
        assert!(!quote.live);
        assert_eq!(quote.time, 1_200);
    }
}

#[test]
fn simulated_prices_follow_the_clock() {
    let env = Env::default();
    let (_, prices) = setup(&env);
    let at = |asset, time| {
        env.ledger().set_timestamp(time);
        prices.quote(&asset).price
    };
    assert_eq!(at(Asset::Stocks, 1_800), 95 * UNIT);
    assert_eq!(at(Asset::Stocks, 2_250), 100 * UNIT);
    assert_eq!(at(Asset::Stocks, 2_700), 105 * UNIT);
    assert_eq!(at(Asset::Stocks, 3_150), 100 * UNIT);
    assert_eq!(at(Asset::Bills, 1_200), UNIT);
    assert_eq!(at(Asset::Bills, 1_200 + YEAR as u64), UNIT * 104 / 100);
}
