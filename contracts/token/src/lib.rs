//! A Tiptoe TEST token (SEP-41). It has no value and exists only on testnet.
//! Contract balances need no trustline, so a brand new account can receive it.
#![no_std]

use soroban_sdk::{
    contract, contracterror, contractevent, contractimpl, contracttype, panic_with_error,
    token::TokenInterface, Address, Env, MuxedAddress, String, Vec,
};

#[contracterror]
#[derive(Clone, Copy, Debug, Eq, PartialEq)]
#[repr(u32)]
pub enum TokenError {
    BadAmount = 1,
    NotEnough = 2,
    NotAllowed = 3,
    BadExpiry = 4,
    NotMinter = 5,
}

#[contracttype]
enum Key {
    Name,
    Symbol,
    Minters,
    Balance(Address),
    Allowance(Address, Address),
}

#[contracttype]
#[derive(Clone)]
struct Allowance {
    amount: i128,
    expires: u32,
}

#[contractevent(topics = ["transfer"], data_format = "single-value")]
struct Transfer {
    #[topic]
    from: Address,
    #[topic]
    to: Address,
    amount: i128,
}

#[contractevent(topics = ["mint"], data_format = "single-value")]
struct Mint {
    #[topic]
    to: Address,
    amount: i128,
}

#[contractevent(topics = ["burn"], data_format = "single-value")]
struct Burn {
    #[topic]
    from: Address,
    amount: i128,
}

#[contractevent(topics = ["approve"], data_format = "vec")]
struct Approve {
    #[topic]
    from: Address,
    #[topic]
    spender: Address,
    amount: i128,
    expires: u32,
}

#[contract]
pub struct Token;

#[contractimpl]
impl Token {
    /// `minters` are the test exchanges. The list can never change.
    pub fn __constructor(env: Env, name: String, symbol: String, minters: Vec<Address>) {
        let store = env.storage().instance();
        store.set(&Key::Name, &name);
        store.set(&Key::Symbol, &symbol);
        store.set(&Key::Minters, &minters);
    }

    pub fn mint(env: Env, minter: Address, to: Address, amount: i128) {
        minter.require_auth();
        let minters: Vec<Address> = env.storage().instance().get(&Key::Minters).unwrap();
        if !minters.contains(&minter) {
            panic_with_error!(&env, TokenError::NotMinter);
        }
        check_amount(&env, amount);
        add(&env, &to, amount);
        Mint { to, amount }.publish(&env);
    }
}

#[contractimpl]
impl TokenInterface for Token {
    fn allowance(env: Env, from: Address, spender: Address) -> i128 {
        read_allowance(&env, &from, &spender).amount
    }

    fn approve(env: Env, from: Address, spender: Address, amount: i128, expiration_ledger: u32) {
        from.require_auth();
        check_amount(&env, amount);
        let now = env.ledger().sequence();
        if amount > 0 && expiration_ledger < now {
            panic_with_error!(&env, TokenError::BadExpiry);
        }
        write_allowance(&env, &from, &spender, amount, expiration_ledger);
        let expires = expiration_ledger;
        Approve { from, spender, amount, expires }.publish(&env);
    }

    fn balance(env: Env, id: Address) -> i128 {
        env.storage().persistent().get(&Key::Balance(id)).unwrap_or(0)
    }

    fn transfer(env: Env, from: Address, to: MuxedAddress, amount: i128) {
        from.require_auth();
        move_tokens(&env, from, to.address(), amount);
    }

    fn transfer_from(env: Env, spender: Address, from: Address, to: Address, amount: i128) {
        spender.require_auth();
        spend(&env, &from, &spender, amount);
        move_tokens(&env, from, to, amount);
    }

    fn burn(env: Env, from: Address, amount: i128) {
        from.require_auth();
        burn_tokens(&env, from, amount);
    }

    fn burn_from(env: Env, spender: Address, from: Address, amount: i128) {
        spender.require_auth();
        spend(&env, &from, &spender, amount);
        burn_tokens(&env, from, amount);
    }

    fn decimals(_env: Env) -> u32 {
        7
    }

    fn name(env: Env) -> String {
        env.storage().instance().get(&Key::Name).unwrap()
    }

    fn symbol(env: Env) -> String {
        env.storage().instance().get(&Key::Symbol).unwrap()
    }
}

fn check_amount(env: &Env, amount: i128) {
    if amount < 0 {
        panic_with_error!(env, TokenError::BadAmount);
    }
}

fn move_tokens(env: &Env, from: Address, to: Address, amount: i128) {
    check_amount(env, amount);
    take(env, &from, amount);
    add(env, &to, amount);
    Transfer { from, to, amount }.publish(env);
}

fn burn_tokens(env: &Env, from: Address, amount: i128) {
    check_amount(env, amount);
    take(env, &from, amount);
    Burn { from, amount }.publish(env);
}

fn take(env: &Env, from: &Address, amount: i128) {
    let balance = Token::balance(env.clone(), from.clone());
    if balance < amount {
        panic_with_error!(env, TokenError::NotEnough);
    }
    write_balance(env, from, balance - amount);
}

fn add(env: &Env, to: &Address, amount: i128) {
    write_balance(env, to, Token::balance(env.clone(), to.clone()) + amount);
}

fn write_balance(env: &Env, id: &Address, balance: i128) {
    let key = Key::Balance(id.clone());
    let store = env.storage().persistent();
    store.set(&key, &balance);
    let max = env.storage().max_ttl();
    store.extend_ttl(&key, max / 2, max);
}

fn read_allowance(env: &Env, from: &Address, spender: &Address) -> Allowance {
    env.storage()
        .temporary()
        .get(&Key::Allowance(from.clone(), spender.clone()))
        .filter(|a: &Allowance| a.expires >= env.ledger().sequence())
        .unwrap_or(Allowance { amount: 0, expires: 0 })
}

fn write_allowance(env: &Env, from: &Address, spender: &Address, amount: i128, expires: u32) {
    let key = Key::Allowance(from.clone(), spender.clone());
    let store = env.storage().temporary();
    store.set(&key, &Allowance { amount, expires });
    if amount > 0 {
        // Panics when `expires` is past the network's limit, about 180 days.
        let ttl = expires - env.ledger().sequence();
        store.extend_ttl(&key, ttl, ttl);
    }
}

fn spend(env: &Env, from: &Address, spender: &Address, amount: i128) {
    check_amount(env, amount);
    let allowance = read_allowance(env, from, spender);
    if allowance.amount < amount {
        panic_with_error!(env, TokenError::NotAllowed);
    }
    write_allowance(env, from, spender, allowance.amount - amount, allowance.expires);
}

#[cfg(test)]
mod test;
