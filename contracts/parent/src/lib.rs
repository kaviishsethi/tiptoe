//! A parent's account: one ML-DSA-65 (FIPS 204) public key, checked by the host
//! function from protocol 30 (CAP-0087). Based on Stellar's ML-DSA account example.
#![no_std]

use soroban_sdk::{
    auth::{Context, CustomAccountInterface},
    contract, contractimpl, contracttype,
    crypto::Hash,
    Bytes, BytesN, Env, Error, Vec,
};

pub const PUBLIC_KEY_LEN: usize = 1952;
pub const SIGNATURE_LEN: usize = 3309;

/// Ties a signature to Tiptoe: one made for any other use of the key does not verify here.
pub const CONTEXT: &[u8] = b"tiptoe-v1";

#[contracttype]
enum Key {
    Owner,
}

#[contract]
pub struct Parent;

#[contractimpl]
impl Parent {
    pub fn __constructor(env: Env, public_key: BytesN<PUBLIC_KEY_LEN>) {
        env.storage().instance().set(&Key::Owner, &public_key);
    }

    pub fn public_key(env: Env) -> BytesN<PUBLIC_KEY_LEN> {
        env.storage().instance().get(&Key::Owner).unwrap()
    }

    /// Swaps in a new key. Only the current key can do this.
    pub fn rotate(env: Env, new_key: BytesN<PUBLIC_KEY_LEN>) {
        env.current_contract_address().require_auth();
        env.storage().instance().set(&Key::Owner, &new_key);
    }
}

#[contractimpl]
impl CustomAccountInterface for Parent {
    type Signature = BytesN<SIGNATURE_LEN>;
    type Error = Error;

    /// The host builds the payload from the network, nonce, expiry and exact call,
    /// so checking the signature over it is all this needs to do.
    #[allow(non_snake_case)]
    fn __check_auth(
        env: Env,
        signature_payload: Hash<32>,
        signature: Self::Signature,
        _auth_contexts: Vec<Context>,
    ) -> Result<(), Self::Error> {
        // Panics, and so refuses, when the signature is wrong.
        env.crypto().ml_dsa_65_verify(
            &Self::public_key(env.clone()),
            &signature_payload.into(),
            &signature,
            &Bytes::from_slice(&env, CONTEXT),
        );
        Ok(())
    }
}

#[cfg(test)]
mod test;
