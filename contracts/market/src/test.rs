use soroban_sdk::{testutils::Address as _, vec, Address, Env, String, Vec};
use tiptoe_interfaces::{Asset, ExchangeClient, UNIT};
use tiptoe_prices::{Prices, PricesArgs, PricesClient};
use tiptoe_token::{Token, TokenArgs, TokenClient};

use crate::{Market, MarketArgs, MarketClient, FAUCET_AMOUNT};

#[test]
fn fills_at_the_oracle_price_less_the_spread() {
    let env = Env::default();
    env.mock_all_auths();
    let market = Address::generate(&env);
    let name = String::from_str(&env, "Test");
    let minters = vec![&env, market.clone()];
    let mut tokens: Vec<Address> = vec![&env];
    for _ in Asset::ALL {
        let args = TokenArgs::__constructor(&name, &name, &minters);
        tokens.push_back(env.register(Token, args));
    }
    let feed = Address::generate(&env);
    let prices = env.register(Prices, PricesArgs::__constructor(&feed, &feed, &feed));
    PricesClient::new(&env, &prices).post(&(95 * UNIT), &0);
    env.register_at(&market, Market, MarketArgs::__constructor(&prices, &tokens, &1_000));

    let user = Address::generate(&env);
    let (cash, stocks) = (tokens.get_unchecked(0), tokens.get_unchecked(1));
    MarketClient::new(&env, &market).faucet(&user);
    assert_eq!(TokenClient::new(&env, &cash).balance(&user), FAUCET_AMOUNT);

    // Stocks were posted at $95, so $950 buys 10 less 0.1%.
    ExchangeClient::new(&env, &market).swap(&user, &cash, &stocks, &(950 * UNIT));
    assert_eq!(TokenClient::new(&env, &cash).balance(&user), FAUCET_AMOUNT - 950 * UNIT);
    assert_eq!(TokenClient::new(&env, &stocks).balance(&user), 10 * UNIT * 999 / 1_000);
}
