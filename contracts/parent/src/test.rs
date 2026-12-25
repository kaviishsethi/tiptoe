extern crate std;

use ml_dsa::{ExpandedSigningKey, MlDsa65};
use soroban_sdk::{
    testutils::{BytesN as _, MockAuth, MockAuthInvoke},
    vec, Address, Bytes, BytesN, Env, IntoVal, InvokeError, Symbol, Val, Vec,
};

use crate::{
    AccountError, Parent, ParentArgs, ParentClient, Signature, CONTEXT, PUBLIC_KEY_LEN,
    SIGNATURE_LEN,
};

type Secret = ExpandedSigningKey<MlDsa65>;

fn key(seed: u8) -> Secret {
    ExpandedSigningKey::from_seed(&[seed; 32].into())
}

fn public(env: &Env, key: &Secret) -> BytesN<PUBLIC_KEY_LEN> {
    BytesN::from_array(env, &key.verifying_key().encode().into())
}

/// An account opened with `key(0)`.
fn account(env: &Env) -> ParentClient<'_> {
    let id = env.register(Parent, ParentArgs::__constructor(&public(env, &key(0))));
    ParentClient::new(env, &id)
}

/// What the account says to `signer`'s signature over a fresh payload, said to be from `named`.
fn check(account: &ParentClient, signer: &Secret, named: &Secret) -> Result<(), InvokeError> {
    let payload = BytesN::random(&account.env);
    answer(account, &payload, sign(&account.env, signer, named, &payload, CONTEXT))
}

fn sign(env: &Env, by: &Secret, named: &Secret, payload: &BytesN<32>, context: &[u8]) -> Val {
    let signature = by.sign_deterministic(&payload.to_array(), context).unwrap();
    let signature = BytesN::<SIGNATURE_LEN>::from_array(env, &signature.encode().into());
    Signature { public_key: public(env, named), signature }.into_val(env)
}

fn answer(account: &ParentClient, payload: &BytesN<32>, signature: Val) -> Result<(), InvokeError> {
    let env = &account.env;
    env.try_invoke_contract_check_auth::<AccountError>(
        &account.address,
        payload,
        signature,
        &vec![env],
    )
    .map_err(|error| error.map_or_else(|other| other, Into::into))
}

fn accepts(account: &ParentClient, signer: &Secret) -> bool {
    check(account, signer, signer).is_ok()
}

const UNKNOWN: Result<(), InvokeError> =
    Err(InvokeError::Contract(AccountError::UnknownKey as u32));

#[test]
fn only_a_listed_key_signing_this_payload_for_tiptoe_is_accepted() {
    let env = Env::default();
    let (account, owner) = (account(&env), key(0));
    let (payload, other) = (BytesN::random(&env), BytesN::random(&env));

    assert_eq!(answer(&account, &payload, sign(&env, &owner, &owner, &payload, CONTEXT)), Ok(()));
    assert!(answer(&account, &payload, sign(&env, &owner, &owner, &other, CONTEXT)).is_err());
    assert!(answer(&account, &payload, sign(&env, &owner, &owner, &payload, b"")).is_err());
    assert_eq!(check(&account, &key(1), &key(1)), UNKNOWN, "a stranger");
}

#[test]
fn each_of_two_keys_is_accepted_alone_and_only_under_its_own_name() {
    let env = Env::default();
    let (account, first, second, stranger) = (account(&env), key(0), key(1), key(2));
    account.mock_all_auths().set_keys(&public(&env, &first), &Some(public(&env, &second)));

    assert!(accepts(&account, &first));
    assert!(accepts(&account, &second));
    assert_eq!(check(&account, &stranger, &stranger), UNKNOWN);
    // Both keys are listed here, and still a signature must be from the one it names.
    assert!(check(&account, &first, &second).is_err());
    assert!(check(&account, &second, &first).is_err());
    // A stranger gains nothing by naming a listed key, or a listed key by naming a stranger.
    assert!(check(&account, &stranger, &first).is_err());
    assert_eq!(check(&account, &first, &stranger), UNKNOWN);
}

#[test]
fn a_key_that_was_replaced_or_removed_is_refused_from_then_on() {
    let env = Env::default();
    let (account, first, second, third) = (account(&env), key(0), key(1), key(2));
    let keys = account.mock_all_auths();
    let [a, b, c] = [&first, &second, &third].map(|key| public(&env, key));

    keys.set_keys(&a, &Some(b.clone()));
    keys.set_keys(&c, &Some(b.clone()));
    assert_eq!(check(&account, &first, &first), UNKNOWN, "replaced");
    assert!(accepts(&account, &second) && accepts(&account, &third));

    keys.set_keys(&b, &None);
    assert_eq!(check(&account, &third, &third), UNKNOWN, "removed");
    assert!(accepts(&account, &second));
    assert_eq!(account.keys(), vec![&env, b]);
}

#[test]
fn there_is_never_no_key_and_never_a_third() {
    let env = Env::default();
    let account = account(&env);
    let [a, b, c] = [0, 1, 2].map(|seed| public(&env, &key(seed)));
    let before = account.keys();
    env.mock_all_auths();
    let set = |args: Vec<Val>| {
        let method = Symbol::new(&env, "set_keys");
        env.try_invoke_contract::<(), InvokeError>(&account.address, &method, args).is_ok()
    };
    let none = Option::<BytesN<PUBLIC_KEY_LEN>>::None;
    let short = Bytes::from_slice(&env, &[7; PUBLIC_KEY_LEN - 1]);

    assert!(!set(vec![&env]));
    assert!(!set((none.clone(), none.clone()).into_val(&env)));
    assert!(!set((none.clone(), &b).into_val(&env)));
    assert!(!set((&a, &b, &c).into_val(&env)));
    assert!(!set((&short, none).into_val(&env)), "not a key");
    assert!(!set((&a, &short).into_val(&env)), "not a key");
    assert_eq!(account.keys(), before);

    // A list that named one key twice would look like two guardians.
    account.set_keys(&b, &Some(b.clone()));
    assert_eq!(account.keys(), vec![&env, b.clone()]);
    account.set_keys(&a, &Some(b.clone()));
    assert_eq!(account.keys(), vec![&env, a, b]);
}

#[test]
fn only_the_account_itself_can_change_its_keys() {
    let env = Env::default();
    let account = account(&env);
    let [a, b] = [0, 1].map(|seed| public(&env, &key(seed)));
    let set = |by: &Address| {
        let args = (&a, &b).into_val(&env);
        let contract = &account.address;
        let invoke = MockAuthInvoke { contract, fn_name: "set_keys", args, sub_invokes: &[] };
        let auths = [MockAuth { address: by, invoke: &invoke }];
        account.mock_auths(&auths).try_set_keys(&a, &Some(b.clone())).is_ok()
    };
    let elsewhere = env.register(Parent, ParentArgs::__constructor(&b));

    assert!(account.try_set_keys(&a, &Some(b.clone())).is_err(), "nobody approved");
    assert!(!set(&elsewhere), "another account approved");
    assert_eq!(account.keys(), vec![&env, a.clone()]);
    account.mock_all_auths().set_keys(&a, &Some(b.clone()));
    assert_eq!(env.auths()[0].0, account.address, "whose approval it asked for");
    assert_eq!(account.keys(), vec![&env, a.clone(), b.clone()]);
}
