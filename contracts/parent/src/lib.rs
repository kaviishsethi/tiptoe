//! A parent's account: one or two ML-DSA-65 (FIPS 204) public keys, either of which can act
//! alone, checked by the host function from protocol 30 (CAP-0087). Based on Stellar's
//! ML-DSA account example.
#![no_std]

use soroban_sdk::{
    auth::{Context, CustomAccountInterface},
    contract, contracterror, contractimpl, contracttype,
    crypto::Hash,
    vec, Bytes, BytesN, Env, Vec,
};

pub const PUBLIC_KEY_LEN: usize = 1952;
pub const SIGNATURE_LEN: usize = 3309;

/// Ties a signature to Tiptoe: one made for any other use of the key does not verify here.
pub const CONTEXT: &[u8] = b"tiptoe-v1";

#[contracterror]
#[derive(Clone, Copy, Debug, Eq, PartialEq)]
#[repr(u32)]
pub enum AccountError {
    /// The signature names a key this account does not list.
    UnknownKey = 1,
}

/// A signature and the key that made it.
#[contracttype]
#[derive(Clone)]
pub struct Signature {
    pub public_key: BytesN<PUBLIC_KEY_LEN>,
    pub signature: BytesN<SIGNATURE_LEN>,
}

#[contracttype]
enum Key {
    Keys,
}

#[contract]
pub struct Parent;

#[contractimpl]
impl Parent {
    pub fn __constructor(env: Env, public_key: BytesN<PUBLIC_KEY_LEN>) {
        env.storage().instance().set(&Key::Keys, &vec![&env, public_key]);
    }

    pub fn keys(env: Env) -> Vec<BytesN<PUBLIC_KEY_LEN>> {
        env.storage().instance().get(&Key::Keys).unwrap()
    }

    /// Makes these the only keys: how a second one is added, a lost one replaced or either
    /// removed. Any key listed now can approve it. There is always a first key and never a
    /// third, because the arguments leave no way to say so. The same key twice is one key.
    pub fn set_keys(
        env: Env,
        first: BytesN<PUBLIC_KEY_LEN>,
        second: Option<BytesN<PUBLIC_KEY_LEN>>,
    ) {
        env.current_contract_address().require_auth();
        let mut keys = vec![&env, first.clone()];
        keys.extend(second.filter(|key| *key != first));
        env.storage().instance().set(&Key::Keys, &keys);
    }
}

#[contractimpl]
impl CustomAccountInterface for Parent {
    type Signature = Signature;
    type Error = AccountError;

    /// The host builds the payload from the network, nonce, expiry and exact call, so all
    /// this needs to check is that a listed key signed it.
    #[allow(non_snake_case)]
    fn __check_auth(
        env: Env,
        signature_payload: Hash<32>,
        signature: Signature,
        _auth_contexts: Vec<Context>,
    ) -> Result<(), AccountError> {
        if !Self::keys(env.clone()).contains(&signature.public_key) {
            return Err(AccountError::UnknownKey);
        }
        // Panics, and so refuses, when the signature is wrong.
        env.crypto().ml_dsa_65_verify(
            &signature.public_key,
            &signature_payload.into(),
            &signature.signature,
            &Bytes::from_slice(&env, CONTEXT),
        );
        Ok(())
    }
}

#[cfg(test)]
mod test;
