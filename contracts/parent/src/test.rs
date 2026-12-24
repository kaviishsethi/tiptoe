extern crate std;

use ml_dsa::{ExpandedSigningKey, MlDsa65};
use soroban_sdk::{testutils::BytesN as _, vec, Address, BytesN, Env, Error, IntoVal, Val};

use crate::{Parent, ParentArgs, ParentClient, CONTEXT, PUBLIC_KEY_LEN, SIGNATURE_LEN};

fn key(seed: u8) -> ExpandedSigningKey<MlDsa65> {
    ExpandedSigningKey::from_seed(&[seed; 32].into())
}

fn public(env: &Env, key: &ExpandedSigningKey<MlDsa65>) -> BytesN<PUBLIC_KEY_LEN> {
    BytesN::from_array(env, &key.verifying_key().encode().into())
}

fn sign(env: &Env, key: &ExpandedSigningKey<MlDsa65>, payload: &BytesN<32>, context: &[u8]) -> Val {
    let signature = key.sign_deterministic(&payload.to_array(), context).unwrap();
    BytesN::<SIGNATURE_LEN>::from_array(env, &signature.encode().into()).into_val(env)
}

fn accepts(env: &Env, account: &Address, payload: &BytesN<32>, signature: Val) -> bool {
    env.try_invoke_contract_check_auth::<Error>(account, payload, signature, &vec![env]).is_ok()
}

#[test]
fn only_the_owner_signing_this_payload_for_tiptoe_is_accepted() {
    let env = Env::default();
    let owner = key(0);
    let account = env.register(Parent, ParentArgs::__constructor(&public(&env, &owner)));
    let payload = BytesN::random(&env);
    let other = BytesN::random(&env);

    assert!(accepts(&env, &account, &payload, sign(&env, &owner, &payload, CONTEXT)));
    assert!(!accepts(&env, &account, &payload, sign(&env, &key(1), &payload, CONTEXT)));
    assert!(!accepts(&env, &account, &payload, sign(&env, &owner, &other, CONTEXT)));
    assert!(!accepts(&env, &account, &payload, sign(&env, &owner, &payload, b"")));
}

#[test]
fn rotating_moves_control_to_the_new_key() {
    let env = Env::default();
    let (old, new) = (key(0), key(1));
    let account = env.register(Parent, ParentArgs::__constructor(&public(&env, &old)));
    let client = ParentClient::new(&env, &account);

    assert!(client.try_rotate(&public(&env, &new)).is_err(), "needs the account's approval");
    client.mock_all_auths().rotate(&public(&env, &new));

    let payload = BytesN::random(&env);
    assert!(accepts(&env, &account, &payload, sign(&env, &new, &payload, CONTEXT)));
    assert!(!accepts(&env, &account, &payload, sign(&env, &old, &payload, CONTEXT)));
}
