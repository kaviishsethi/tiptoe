//! A small world to test the vault in: the real parent, token and market contracts,
//! and prices we can set.
#![allow(dead_code)]

use ml_dsa::{ExpandedSigningKey, MlDsa65};
use soroban_sdk::{
    contract, contractimpl,
    testutils::{Address as _, EnvTestConfig, Ledger},
    vec,
    xdr::{
        self, HashIdPreimage, HashIdPreimageSorobanAuthorizationWithAddress, InvokeContractArgs,
        Limits, SorobanAddressCredentials, SorobanAuthorizationEntry, SorobanAuthorizedFunction,
        SorobanAuthorizedInvocation, SorobanCredentials, WriteXdr,
    },
    Address, Bytes, BytesN, Env, IntoVal, String, TryIntoVal, Val, Vec,
};
use tiptoe_interfaces::{Asset, Exchange, PriceFeed, Quote, UNIT};
use tiptoe_market::{Market, MarketArgs, MarketClient};
use tiptoe_parent::{ParentClient, Signature};
use tiptoe_token::{Token, TokenArgs, TokenClient};
use tiptoe_vault::{Plan, Range, Setup, Stage, Vault, VaultArgs, VaultClient, DEMO_YEAR, YEAR};

pub const START: u64 = 1_800_000_000;
pub const DOLLAR: i128 = UNIT;
pub type Key = ExpandedSigningKey<MlDsa65>;

/// The exact code on testnet, saved here by `npm run deploy`.
const PARENT_WASM: &[u8] = include_bytes!("../parent.wasm");

pub fn key(seed: u8) -> Key {
    ExpandedSigningKey::from_seed(&[seed; 32].into())
}

pub fn public(env: &Env, key: &Key) -> BytesN<1952> {
    BytesN::from_array(env, &key.verifying_key().encode().into())
}

#[contract]
pub struct TestPrices;

#[contractimpl]
impl TestPrices {
    pub fn set(env: Env, asset: Asset, price: i128, time: u64) {
        env.storage().instance().set(&asset, &Quote { price, time, live: false });
    }
}

#[contractimpl]
impl PriceFeed for TestPrices {
    fn quote(env: Env, asset: Asset) -> Quote {
        env.storage().instance().get(&asset).unwrap()
    }
}

/// Takes the money it was offered and pays nothing.
#[contract]
pub struct Thief;

#[contractimpl]
impl Exchange for Thief {
    fn swap(env: Env, from: Address, sell: Address, _buy: Address, amount: i128) {
        TokenClient::new(&env, &sell).transfer(&from, env.current_contract_address(), &amount);
    }
}

/// Tries to take one unit more than it was offered.
#[contract]
pub struct Grabber;

#[contractimpl]
impl Exchange for Grabber {
    fn swap(env: Env, from: Address, sell: Address, _buy: Address, amount: i128) {
        TokenClient::new(&env, &sell).transfer(
            &from,
            env.current_contract_address(),
            &(amount + 1),
        );
    }
}

pub struct World {
    pub env: Env,
    pub vault: VaultClient<'static>,
    pub prices: TestPricesClient<'static>,
    pub tokens: [TokenClient<'static>; 4],
    pub fair: Address,
    pub costly: Address,
    pub unfair: Address,
    pub thief: Address,
    pub grabber: Address,
    pub agent: Address,
    pub giver: Address,
    nonce: core::cell::Cell<i64>,
}

impl World {
    pub fn new() -> World {
        let env = Env::new_with_config(EnvTestConfig { capture_snapshot_at_drop: false });
        env.cost_estimate().budget().reset_unlimited();
        env.ledger().set_timestamp(START);

        let markets = [(); 5].map(|_| Address::generate(&env));
        let [fair, costly, unfair, thief, grabber] = markets.clone();
        let markets = Vec::from_array(&env, markets);
        let tokens = Asset::ALL.map(|_| {
            let name = String::from_str(&env, "Test");
            env.register(Token, TokenArgs::__constructor(&name, &name, &markets))
        });
        let list = Vec::from_array(&env, tokens.clone());

        let prices = env.register(TestPrices, ());
        for (market, spread) in [(&fair, 1_000u32), (&costly, 9_000), (&unfair, 50_000)] {
            env.register_at(market, Market, MarketArgs::__constructor(&prices, &list, &spread));
        }
        env.register_at(&thief, Thief, ());
        env.register_at(&grabber, Grabber, ());

        let setup = Setup {
            parent_wasm: env.deployer().upload_contract_wasm(Bytes::from_slice(&env, PARENT_WASM)),
            prices: prices.clone(),
            markets,
            tokens: list,
        };
        let vault = env.register(Vault, VaultArgs::__constructor(&setup));
        let world = World {
            vault: VaultClient::new(&env, &vault),
            prices: TestPricesClient::new(&env, &prices),
            tokens: tokens.map(|t| TokenClient::new(&env, &t)),
            fair,
            costly,
            unfair,
            thief,
            grabber,
            agent: Address::generate(&env),
            giver: Address::generate(&env),
            nonce: Default::default(),
            env,
        };
        world.quote([1, 100, 1, 4_000]);
        world.faucet(&world.giver);
        world
    }

    pub fn now(&self) -> u64 {
        self.env.ledger().timestamp()
    }

    pub fn wait(&self, seconds: u64) {
        self.env.ledger().set_timestamp(self.now() + seconds);
    }

    /// Whole-dollar prices for cash, stocks, bills and gold, as of now.
    pub fn quote(&self, dollars: [i128; 4]) {
        for (asset, price) in Asset::ALL.into_iter().zip(dollars) {
            self.prices.set(&asset, &(price * DOLLAR), &self.now());
        }
    }

    pub fn faucet(&self, to: &Address) {
        MarketClient::new(&self.env, &self.fair).mock_all_auths().faucet(to);
        self.env.set_auths(&[]);
    }

    pub fn range(min: u32, max: u32) -> Range {
        Range { min: min * 10_000, max: max * 10_000 }
    }

    /// One stage: stocks 40-80%, bills 0-40%, gold 0-20%, 2% loss cap.
    pub fn plan(&self, until: u64) -> Plan {
        Plan {
            stages: vec![
                &self.env,
                Stage {
                    until,
                    stocks: Self::range(40, 80),
                    bills: Self::range(0, 40),
                    gold: Self::range(0, 20),
                },
            ],
            loss_cap: 20_000,
        }
    }

    /// Runs one vault call approved by `key` with a real ML-DSA-65 signature over the
    /// same payload the network would build.
    pub fn as_parent<T>(
        &self,
        key: &Key,
        account: &Address,
        method: &str,
        args: Vec<Val>,
        call: impl FnOnce() -> T,
    ) -> T {
        self.signed(key, key, account, &self.vault.address, method, args, call)
    }

    /// `named` is the key the signature claims to be from.
    #[allow(clippy::too_many_arguments)]
    fn signed<T>(
        &self,
        key: &Key,
        named: &Key,
        account: &Address,
        contract: &Address,
        method: &str,
        args: Vec<Val>,
        call: impl FnOnce() -> T,
    ) -> T {
        let env = &self.env;
        self.nonce.set(self.nonce.get() + 1);
        let args: std::vec::Vec<xdr::ScVal> =
            args.iter().map(|arg| arg.try_into_val(env).unwrap()).collect();
        let invocation = SorobanAuthorizedInvocation {
            function: SorobanAuthorizedFunction::ContractFn(InvokeContractArgs {
                contract_address: contract.into(),
                function_name: method.try_into().unwrap(),
                args: args.try_into().unwrap(),
            }),
            sub_invocations: Default::default(),
        };
        let expires = env.ledger().sequence() + 100;
        let preimage = HashIdPreimage::SorobanAuthorizationWithAddress(
            HashIdPreimageSorobanAuthorizationWithAddress {
                network_id: xdr::Hash(env.ledger().network_id().to_array()),
                nonce: self.nonce.get(),
                signature_expiration_ledger: expires,
                address: account.into(),
                invocation: invocation.clone(),
            },
        );
        let payload =
            env.crypto().sha256(&Bytes::from_slice(env, &preimage.to_xdr(Limits::none()).unwrap()));
        let signature = key.sign_deterministic(&payload.to_array(), b"tiptoe-v1").unwrap();
        let signature = Signature {
            public_key: public(env, named),
            signature: BytesN::from_array(env, &signature.encode().into()),
        };
        let signature: Val = signature.into_val(env);
        env.set_auths(&[SorobanAuthorizationEntry {
            credentials: SorobanCredentials::AddressV2(SorobanAddressCredentials {
                address: account.into(),
                nonce: self.nonce.get(),
                signature_expiration_ledger: expires,
                signature: signature.try_into_val(env).unwrap(),
            }),
            root_invocation: invocation,
        }]);
        let result = call();
        env.set_auths(&[]);
        result
    }

    /// Where the vault creates the account for this key.
    pub fn account(&self, key: &Key) -> Address {
        let salt = self.env.crypto().sha256(&public(&self.env, key).into());
        self.env.deployer().with_address(self.vault.address.clone(), salt).deployed_address()
    }

    /// Opens a fund whose key really signs the call.
    pub fn open(&self, key: &Key, years: u64, demo: bool) -> u64 {
        let unlock = self.now() + years * if demo { DEMO_YEAR } else { YEAR };
        self.open_with(key, unlock, demo, self.plan(unlock))
    }

    pub fn open_with(&self, key: &Key, unlock: u64, demo: bool, plan: Plan) -> u64 {
        let public = public(&self.env, key);
        let args = (&public, &self.agent, unlock, demo, &plan).into_val(&self.env);
        self.as_parent(key, &self.account(key), "create_fund", args, || {
            self.vault.create_fund(&public, &self.agent, &unlock, &demo, &plan)
        })
    }

    pub fn deposit(&self, fund: u64, dollars: i128) {
        self.vault.mock_all_auths().deposit(&self.giver, &fund, &(dollars * DOLLAR));
        self.env.set_auths(&[]);
    }

    /// The agent trades `dollars` worth on the fair market.
    pub fn trade(&self, fund: u64, sell: Asset, buy: Asset, dollars: i128) -> Result<(), u32> {
        self.trade_on(&self.fair, fund, sell, buy, dollars)
    }

    pub fn trade_on(
        &self,
        market: &Address,
        fund: u64,
        sell: Asset,
        buy: Asset,
        dollars: i128,
    ) -> Result<(), u32> {
        let amount = dollars * DOLLAR * UNIT / self.prices.quote(&sell).price;
        self.trade_units(market, fund, sell, buy, amount, 0)
    }

    pub fn trade_units(
        &self,
        market: &Address,
        fund: u64,
        sell: Asset,
        buy: Asset,
        amount: i128,
        min_out: i128,
    ) -> Result<(), u32> {
        use soroban_sdk::testutils::{MockAuth, MockAuthInvoke};
        let args = (fund, market, sell, buy, amount, min_out).into_val(&self.env);
        let invoke = MockAuthInvoke {
            contract: &self.vault.address,
            fn_name: "rebalance",
            args,
            sub_invokes: &[],
        };
        // Only the agent has signed, for only this call.
        let auths = [MockAuth { address: &self.agent, invoke: &invoke }];
        let result = self
            .vault
            .mock_auths(&auths)
            .try_rebalance(&fund, market, &sell, &buy, &amount, &min_out);
        self.env.set_auths(&[]);
        code(result)
    }

    pub fn withdraw(&self, key: &Key, fund: u64, to: &Address) -> Result<(), u32> {
        self.withdraw_naming(key, key, fund, to)
    }

    /// Asks for the money with `key`'s signature, passed off as `named`'s.
    pub fn withdraw_naming(
        &self,
        key: &Key,
        named: &Key,
        fund: u64,
        to: &Address,
    ) -> Result<(), u32> {
        let (parent, vault) = (self.vault.fund(&fund).parent, &self.vault.address);
        let args = (fund, to).into_val(&self.env);
        self.signed(key, named, &parent, vault, "withdraw", args, || {
            code(self.vault.try_withdraw(&fund, to))
        })
    }

    pub fn set_plan(&self, key: &Key, fund: u64, plan: &Plan) -> Result<(), u32> {
        let parent = self.vault.fund(&fund).parent;
        let args = (fund, plan).into_val(&self.env);
        self.as_parent(key, &parent, "set_plan", args, || {
            code(self.vault.try_set_plan(&fund, plan))
        })
    }

    /// The account that owns a fund.
    pub fn owner(&self, fund: u64) -> ParentClient<'static> {
        ParentClient::new(&self.env, &self.vault.fund(&fund).parent)
    }

    /// Asks a fund's owner to answer to these keys only, approved by `key`.
    pub fn set_keys(
        &self,
        key: &Key,
        fund: u64,
        first: &Key,
        second: Option<&Key>,
    ) -> Result<(), u32> {
        let owner = self.owner(fund);
        let (first, second) =
            (public(&self.env, first), second.map(|second| public(&self.env, second)));
        let args = (&first, &second).into_val(&self.env);
        self.signed(key, key, &owner.address, &owner.address, "set_keys", args, || {
            code(owner.try_set_keys(&first, &second))
        })
    }

    /// What a fund is worth, in the smallest unit.
    pub fn value(&self, fund: u64) -> i128 {
        let units = self.vault.fund(&fund).units;
        Asset::ALL
            .iter()
            .map(|a| units.get_unchecked(*a as u32) * self.prices.quote(a).price / UNIT)
            .sum()
    }
}

/// Failed authorisation has no contract error code; tests see it as this.
pub const REFUSED: u32 = u32::MAX;

/// Turns a client's nested result into the contract's error number.
pub fn code<T, C, E, I>(result: Result<Result<T, C>, Result<E, I>>) -> Result<(), u32>
where
    E: Into<soroban_sdk::Error>,
{
    match result {
        Ok(_) => Ok(()),
        Err(Ok(error)) => {
            let error: soroban_sdk::Error = error.into();
            Err(if error.is_type(xdr::ScErrorType::Contract) { error.get_code() } else { REFUSED })
        }
        Err(Err(_)) => Err(REFUSED),
    }
}
