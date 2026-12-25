use soroban_sdk::{
    contract, contractimpl,
    testutils::{Address as _, Ledger, MockAuth, MockAuthInvoke},
    Address, BytesN, Env, Error, IntoVal, InvokeError, I256,
};
use tiptoe_interfaces::{Asset, PriceFeedClient, Quote, UNIT};

use crate::{
    Chainlink, FeedAsset, Posted, PriceData, PriceError, Prices, PricesArgs, PricesClient,
    Reflector, Round, CHAINLINK_GOLD, CHAINLINK_MAX_AGE, MAX_BILLS_YEARLY, REFLECTOR_MAX_AGE, YEAR,
};

/// What both feeds really answered on testnet at NOW, 25 December 2026: $3,570.66 with 14
/// decimals, and $3,664.06 with 18, posted 20 hours before.
const NOW: u64 = 1_798_210_631;
const REFLECTOR: (i128, u64) = (357_066_296_420_971_513, 1_798_210_500);
const CHAINLINK: (i128, u64) = (3_664_063_000_000_000_000_000, 1_798_137_104);

/// Answers the way Reflector does: 14 decimals, stamped when the round closed.
#[contract]
struct TestReflector;

#[contractimpl]
impl Reflector for TestReflector {
    fn decimals(_env: Env) -> u32 {
        14
    }

    fn lastprice(env: Env, asset: FeedAsset) -> Option<PriceData> {
        let FeedAsset::Other(symbol) = asset else { return None };
        assert_eq!(symbol, soroban_sdk::symbol_short!("XAU"));
        let (price, timestamp) = env.storage().instance().get(&0)?;
        Some(PriceData { price, timestamp })
    }
}

/// Answers the way Chainlink's proxy does: 18 decimals or nothing, and it fails with no price.
#[contract]
struct TestChainlink;

#[contractimpl]
impl Chainlink for TestChainlink {
    fn latest_round(env: Env, data_id: BytesN<32>, decimals: u32) -> Round {
        assert_eq!((data_id.to_array(), decimals), (CHAINLINK_GOLD, 18));
        let (answer, timestamp): (i128, u64) = env.storage().instance().get(&0).unwrap();
        Round { round_id: 1, answer: I256::from_i128(&env, answer), timestamp }
    }
}

/// What the poster read on 25 December 2026: $737.58 for a share of SPYx, and 4.45% a year
/// on 13-week bills.
const STOCKS: i128 = 7_375_800_000;
const BILLS_YEARLY: i128 = 445_000;

struct World<'a> {
    env: Env,
    reflector: Address,
    chainlink: Address,
    poster: Address,
    prices: PriceFeedClient<'a>,
    posts: PricesClient<'a>,
}

impl World<'_> {
    /// Both feeds have an answer.
    fn new() -> Self {
        let world = Self::without_gold();
        world.post(&world.reflector, REFLECTOR);
        world.post(&world.chainlink, CHAINLINK);
        world
    }

    fn without_gold() -> Self {
        let env = Env::default();
        env.ledger().set_timestamp(NOW);
        let reflector = env.register(TestReflector, ());
        let chainlink = env.register(TestChainlink, ());
        let poster = Address::generate(&env);
        let id = env.register(Prices, PricesArgs::__constructor(&reflector, &chainlink, &poster));
        let prices = PriceFeedClient::new(&env, &id);
        let posts = PricesClient::new(&env, &id);
        Self { env, reflector, chainlink, poster, prices, posts }
    }

    /// A post signed by `from` and nobody else.
    fn post_as(&self, from: &Address, stocks: i128, bills_yearly: i128) -> Result<(), ()> {
        let invoke = MockAuthInvoke {
            contract: &self.posts.address,
            fn_name: "post",
            args: (stocks, bills_yearly).into_val(&self.env),
            sub_invokes: &[],
        };
        self.posts
            .mock_auths(&[MockAuth { address: from, invoke: &invoke }])
            .try_post(&stocks, &bills_yearly)
            .map(Result::unwrap)
            .map_err(|_| ())
    }

    fn post(&self, feed: &Address, answer: (i128, u64)) {
        self.env.as_contract(feed, || self.env.storage().instance().set(&0, &answer));
    }

    fn gold(&self) -> Result<Quote, Result<Error, InvokeError>> {
        self.prices.try_quote(&Asset::Gold).map(Result::unwrap)
    }
}

fn no(error: PriceError) -> Result<Quote, Result<Error, InvokeError>> {
    Err(Ok(error.into()))
}

#[test]
fn gold_is_the_middle_of_two_feeds_that_agree_whatever_their_decimals() {
    let world = World::new();
    // Halfway between 3,570.6629642 and 3,664.0630000.
    assert_eq!(world.gold(), Ok(Quote { price: 36_173_629_821, time: REFLECTOR.1, live: true }));
}

#[test]
fn no_gold_price_unless_both_feeds_have_one() {
    let world = World::without_gold();
    assert_eq!(world.gold(), no(PriceError::NoPrice));
    world.post(&world.reflector, REFLECTOR);
    assert_eq!(world.gold(), no(PriceError::NoPrice), "only Reflector");

    let world = World::without_gold();
    world.post(&world.chainlink, CHAINLINK);
    assert_eq!(world.gold(), no(PriceError::NoPrice), "only Chainlink");

    let world = World::new();
    world.post(&world.reflector, (0, REFLECTOR.1));
    assert_eq!(world.gold(), no(PriceError::NoPrice), "zero is not a price");
}

#[test]
fn each_feed_goes_stale_by_its_own_standard() {
    let world = World::new();
    for (feed, price, max_age) in [
        (&world.reflector, REFLECTOR.0, REFLECTOR_MAX_AGE),
        (&world.chainlink, CHAINLINK.0, CHAINLINK_MAX_AGE),
    ] {
        world.post(feed, (price, NOW - max_age - 1));
        assert_eq!(world.gold(), no(PriceError::StalePrice));
        // What a feed that switched to milliseconds would look like.
        world.post(feed, (price, NOW * 1_000));
        assert_eq!(world.gold(), no(PriceError::StalePrice));
        world.post(feed, (price, NOW - max_age));
        assert!(world.gold().is_ok());
    }
}

#[test]
fn no_gold_price_when_the_feeds_are_more_than_five_percent_apart() {
    let world = World::new();
    let post = |reflector: i128, chainlink: i128| {
        world.post(&world.reflector, (reflector * 10i128.pow(12), REFLECTOR.1));
        world.post(&world.chainlink, (chainlink * 10i128.pow(16), CHAINLINK.1));
        world.gold()
    };
    // In cents, with either feed the higher one.
    for (reflector, chainlink) in [(400_000, 420_000), (420_000, 400_000)] {
        assert_eq!(post(reflector, chainlink).unwrap().price, 4_100 * UNIT);
    }
    for (reflector, chainlink) in [(400_000, 420_001), (420_001, 400_000)] {
        assert_eq!(post(reflector, chainlink), no(PriceError::PricesDisagree));
    }
}

#[test]
fn stocks_and_bills_have_no_price_until_the_poster_writes_one() {
    let world = World::without_gold();
    for asset in [Asset::Stocks, Asset::Bills] {
        assert_eq!(world.prices.try_quote(&asset).map(Result::unwrap), no(PriceError::NoPrice));
    }
    world.post_as(&world.poster, STOCKS, BILLS_YEARLY).unwrap();
    assert_eq!(world.prices.quote(&Asset::Stocks), Quote { price: STOCKS, time: NOW, live: true });
    assert_eq!(world.prices.quote(&Asset::Bills), Quote { price: UNIT, time: NOW, live: true });
    // A dollar needs nobody.
    assert_eq!(world.prices.quote(&Asset::Cash), Quote { price: UNIT, time: NOW, live: false });
}

#[test]
fn only_the_poster_can_post() {
    let world = World::without_gold();
    let stranger = Address::generate(&world.env);
    assert_eq!(world.post_as(&stranger, STOCKS, BILLS_YEARLY), Err(()));
    assert_eq!(world.posts.posted(), None);
    assert_eq!(world.posts.poster(), world.poster);
}

#[test]
fn a_post_that_cannot_be_right_is_refused() {
    let world = World::without_gold();
    for (stocks, bills_yearly) in
        [(0, BILLS_YEARLY), (-1, BILLS_YEARLY), (STOCKS, -1), (STOCKS, MAX_BILLS_YEARLY + 1)]
    {
        assert_eq!(world.post_as(&world.poster, stocks, bills_yearly), Err(()));
    }
    assert_eq!(world.post_as(&world.poster, 1, 0), Ok(()));
    assert_eq!(world.post_as(&world.poster, STOCKS, MAX_BILLS_YEARLY), Ok(()));
}

#[test]
fn a_posted_price_keeps_the_time_of_its_post() {
    let world = World::without_gold();
    world.post_as(&world.poster, STOCKS, BILLS_YEARLY).unwrap();
    world.env.ledger().set_timestamp(NOW + 3_600);
    // The price stands, and its age is there for the vault to judge.
    assert_eq!(world.prices.quote(&Asset::Stocks), Quote { price: STOCKS, time: NOW, live: true });
    assert_eq!(world.prices.quote(&Asset::Bills).time, NOW);
}

#[test]
fn bills_earn_the_posted_rate_and_keep_what_they_earned_when_it_changes() {
    let world = World::without_gold();
    let year = YEAR as u64;
    let bills = || world.prices.quote(&Asset::Bills).price;
    world.post_as(&world.poster, STOCKS, UNIT * 4 / 100).unwrap();
    world.env.ledger().set_timestamp(NOW + year / 2);
    assert_eq!(bills(), UNIT * 102 / 100);

    // Half a year at 4%, then a year at 10% on what that made.
    world.post_as(&world.poster, STOCKS, UNIT / 10).unwrap();
    assert_eq!(bills(), UNIT * 102 / 100, "a new rate changes nothing yet");
    assert_eq!(
        world.posts.posted(),
        Some(Posted {
            stocks: STOCKS,
            bills: UNIT * 102 / 100,
            bills_yearly: UNIT / 10,
            time: NOW + year / 2
        })
    );
    world.env.ledger().set_timestamp(NOW + year / 2 + year);
    assert_eq!(bills(), UNIT * 102 / 100 * 110 / 100);
}
