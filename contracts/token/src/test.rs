use soroban_sdk::{
    testutils::{Address as _, Ledger},
    vec, Address, Env, String,
};

use crate::{Token, TokenArgs, TokenClient, TokenError};

fn setup(env: &Env) -> (TokenClient<'_>, Address) {
    env.mock_all_auths();
    let minter = Address::generate(env);
    let name = String::from_str(env, "Test");
    let minters = vec![env, minter.clone()];
    let args = TokenArgs::__constructor(&name, &name, &minters);
    (TokenClient::new(env, &env.register(Token, args)), minter)
}

fn refused<T, E>(result: Result<T, Result<soroban_sdk::Error, E>>, error: TokenError) -> bool {
    matches!(result, Err(Ok(e)) if e == error.into())
}

#[test]
fn only_a_minter_can_mint() {
    let env = Env::default();
    let (token, minter) = setup(&env);
    let user = Address::generate(&env);
    token.mint(&minter, &user, &10);
    assert_eq!(token.balance(&user), 10);
    assert!(refused(token.try_mint(&user, &user, &10), TokenError::NotMinter));
}

#[test]
fn transfers_never_create_or_overdraw() {
    let env = Env::default();
    let (token, minter) = setup(&env);
    let (a, b) = (Address::generate(&env), Address::generate(&env));
    token.mint(&minter, &a, &10);
    token.transfer(&a, &b, &4);
    token.transfer(&a, &a, &6);
    assert_eq!((token.balance(&a), token.balance(&b)), (6, 4));
    assert!(refused(token.try_transfer(&a, &b, &7), TokenError::NotEnough));
    assert!(refused(token.try_transfer(&a, &b, &-1), TokenError::BadAmount));
}

#[test]
fn allowances_are_spent_and_expire() {
    let env = Env::default();
    let (token, minter) = setup(&env);
    let (a, spender) = (Address::generate(&env), Address::generate(&env));
    token.mint(&minter, &a, &100);
    token.approve(&a, &spender, &10, &50);
    token.transfer_from(&spender, &a, &spender, &4);
    assert_eq!(token.allowance(&a, &spender), 6);
    assert!(refused(token.try_transfer_from(&spender, &a, &spender, &7), TokenError::NotAllowed));
    env.ledger().set_sequence_number(51);
    assert_eq!(token.allowance(&a, &spender), 0);
    assert!(refused(token.try_transfer_from(&spender, &a, &spender, &1), TokenError::NotAllowed));
}
