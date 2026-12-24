//! Tiptoe's vault: savings funds for children, kept until a date.
//!
//! Family can only add. The agent can only trade, inside the plan. Only the parent's
//! quantum-safe key can change the plan or, after the unlock date, take money out.
//! There is no admin and no upgrade: nobody can change these rules, including us.
#![no_std]

mod events;
mod fund;
mod plan;

pub use fund::{Fund, Loss, Monthly, DEMO_YEAR, MAX_YEARS, MONTHS, YEAR};
pub use plan::{PerAsset, Plan, Range, Stage, MAX_LOSS_CAP, MAX_STAGES, WHOLE};

use soroban_sdk::{
    auth::{ContractContext, InvokerContractAuthEntry, SubContractInvocation},
    contract, contracterror, contractimpl, contracttype, symbol_short,
    token::TokenClient,
    vec, Address, BytesN, ContractExecutable, Env, IntoVal, Vec,
};
use tiptoe_interfaces::{Asset, ExchangeClient, PriceFeedClient, UNIT};

/// ML-DSA-65 public key, in bytes.
pub const PUBLIC_KEY_LEN: usize = 1952;
/// Reflector posts every 5 minutes; this allows two missed rounds.
pub const MAX_PRICE_AGE: u64 = 900;
/// A trade must bring back at least this much of its value, in millionths.
const FAIR: i128 = 990_000;
/// A gift's token allowance covers this many months, the longest a fund can last.
const ALLOWANCE_MONTHS: i128 = (MAX_YEARS * MONTHS) as i128;

#[contracterror]
#[derive(Clone, Copy, Debug, Eq, PartialEq)]
#[repr(u32)]
pub enum VaultError {
    UnknownFund = 1,
    BadPlan = 2,
    BadDate = 3,
    BadAmount = 4,
    /// The unlock date has not come yet.
    Locked = 5,
    /// The unlock date has passed, so the fund takes no more money.
    Ended = 6,
    NoAgent = 7,
    UnknownMarket = 8,
    SameAsset = 9,
    NotEnough = 10,
    StalePrice = 11,
    BadPrice = 12,
    OutsidePlan = 13,
    LossCap = 14,
    PlanEnded = 15,
    UnknownMonthly = 16,
    NotDue = 17,
}

/// Fixed at deployment.
#[contracttype]
#[derive(Clone)]
pub struct Setup {
    /// The only code a fund's owner can run: an account with an ML-DSA-65 key.
    pub parent_wasm: BytesN<32>,
    pub prices: Address,
    /// Where the agent may trade. Their prices are checked, not trusted.
    pub markets: Vec<Address>,
    /// In `Asset` order.
    pub tokens: Vec<Address>,
}

#[contracttype]
enum Key {
    Setup,
    Funds,
    Fund(u64),
    Monthly(u64, u32),
}

#[contract]
pub struct Vault;

#[contractimpl]
impl Vault {
    pub fn __constructor(env: Env, setup: Setup) {
        env.storage().instance().set(&Key::Setup, &setup);
    }

    /// Opens a fund owned by the account that holds `parent_key`, creating that
    /// account first if needed. The key itself must approve this exact call, so a
    /// fund can never belong to a key nobody holds or start with a plan its parent
    /// did not sign.
    pub fn create_fund(
        env: Env,
        parent_key: BytesN<PUBLIC_KEY_LEN>,
        agent: Address,
        unlock: u64,
        demo: bool,
        plan: Plan,
    ) -> Result<u64, VaultError> {
        let now = env.ledger().timestamp();
        if unlock <= now || unlock > now + MAX_YEARS * fund::year(demo) {
            return Err(VaultError::BadDate);
        }
        plan.check(unlock)?;

        let salt = env.crypto().sha256(&parent_key.clone().into());
        let account = env.deployer().with_current_contract(salt);
        let parent = account.deployed_address();
        if !parent.exists() {
            account
                .deploy_contract(ContractExecutable::Wasm(setup(&env).parent_wasm), (parent_key,));
        }
        parent.require_auth();

        let id = Self::funds(env.clone()) + 1;
        env.storage().instance().set(&Key::Funds, &id);
        let fund = Fund {
            parent: parent.clone(),
            agent: Some(agent),
            demo,
            created: now,
            unlock,
            plan,
            units: Vec::from_array(&env, [0; 4]),
            put_in: Vec::new(&env),
            losses: Vec::new(&env),
            monthlies: 0,
        };
        save(&env, id, &fund);
        events::Created { fund: id, parent }.publish(&env);
        Ok(id)
    }

    /// Anyone can add test dollars. Nobody can take them back.
    pub fn deposit(env: Env, from: Address, fund: u64, amount: i128) -> Result<(), VaultError> {
        from.require_auth();
        if amount <= 0 {
            return Err(VaultError::BadAmount);
        }
        let mut state = open_fund(&env, fund)?;
        cash(&env).transfer(&from, env.current_contract_address(), &amount);
        state.credit(&env, env.ledger().timestamp(), amount);
        save(&env, fund, &state);
        events::Deposit { fund, from, amount, monthly: false }.publish(&env);
        Ok(())
    }

    /// Promises `amount` every month, the first one due now. The money stays with the
    /// giver until each month's gift is collected.
    ///
    /// The network lets an allowance last about 180 days at most, so `expires` (a
    /// ledger number) is when the giver has to start again.
    pub fn start_monthly(
        env: Env,
        from: Address,
        fund: u64,
        amount: i128,
        expires: u32,
    ) -> Result<u32, VaultError> {
        from.require_auth();
        if amount <= 0 {
            return Err(VaultError::BadAmount);
        }
        let mut state = open_fund(&env, fund)?;

        // Added to what is already allowed: one giver may support several children.
        let (cash, vault) = (cash(&env), env.current_contract_address());
        let allowed = cash.allowance(&from, &vault) + amount * ALLOWANCE_MONTHS;
        cash.approve(&from, &vault, &allowed, &expires);

        // Numbered entries, not a list, so nobody can fill up a fund with junk gifts.
        let index = state.monthlies;
        state.monthlies += 1;
        save(&env, fund, &state);
        let next_due = env.ledger().timestamp();
        save_monthly(&env, fund, index, &Monthly { from: from.clone(), amount, next_due });
        events::MonthlyStarted { fund, index, from, amount }.publish(&env);
        Ok(index)
    }

    pub fn stop_monthly(env: Env, fund: u64, index: u32) -> Result<(), VaultError> {
        load_monthly(&env, fund, index)?.from.require_auth();
        env.storage().persistent().remove(&Key::Monthly(fund, index));
        events::MonthlyStopped { fund, index }.publish(&env);
        Ok(())
    }

    /// Anyone can call this once a gift is due. It takes one month's amount, or
    /// nothing when the giver is short. Missed months are gone: they never add up.
    /// Returns whether money moved.
    pub fn collect(env: Env, fund: u64, index: u32) -> Result<bool, VaultError> {
        let mut state = open_fund(&env, fund)?;
        let mut monthly = load_monthly(&env, fund, index)?;
        let now = env.ledger().timestamp();
        if now < monthly.next_due {
            return Err(VaultError::NotDue);
        }
        let months = (now - monthly.next_due) / state.month() + 1;
        monthly.next_due += months * state.month();
        save_monthly(&env, fund, index, &monthly);

        let Monthly { from, amount, .. } = monthly;
        let (cash, vault) = (cash(&env), env.current_contract_address());
        if cash.balance(&from) < amount || cash.allowance(&from, &vault) < amount {
            events::Skipped { fund, from, amount }.publish(&env);
            return Ok(false);
        }
        cash.transfer_from(&vault, &from, &vault, &amount);
        state.credit(&env, now, amount);
        save(&env, fund, &state);
        events::Deposit { fund, from, amount, monthly: true }.publish(&env);
        Ok(true)
    }

    /// The agent's only power: swap one approved asset for another. Returns what the
    /// fund received.
    pub fn rebalance(
        env: Env,
        fund: u64,
        market: Address,
        sell: Asset,
        buy: Asset,
        amount: i128,
        min_out: i128,
    ) -> Result<i128, VaultError> {
        let mut state = load(&env, fund)?;
        state.agent.as_ref().ok_or(VaultError::NoAgent)?.require_auth();

        let setup = setup(&env);
        if !setup.markets.contains(&market) {
            return Err(VaultError::UnknownMarket);
        }
        if sell == buy {
            return Err(VaultError::SameAsset);
        }
        let before = state.holdings();
        let (s, b) = (sell as usize, buy as usize);
        if amount <= 0 {
            return Err(VaultError::BadAmount);
        }
        if amount > before[s] {
            return Err(VaultError::NotEnough);
        }
        let now = env.ledger().timestamp();
        let stage = state.plan.stage_at(now)?;
        let prices = fresh_prices(&env, &setup, now)?;

        let bought = trade(&env, &setup, &market, sell, buy, amount);

        // Rounded against the agent, so dust trades cannot slip value past the rules.
        let given = (amount * prices[s] + UNIT - 1) / UNIT;
        let received = bought * prices[b] / UNIT;
        if bought < min_out || received * WHOLE < given * FAIR {
            return Err(VaultError::BadPrice);
        }

        let mut after = before;
        after[s] -= amount;
        after[b] += bought;
        plan::check_mix(&stage, &prices, &before, &after)?;

        let lost = (given - received).max(0);
        state.add_loss(&env, now, lost, plan::value(&before, &prices))?;
        state.set_holdings(&env, after);
        save(&env, fund, &state);
        events::Rebalanced { fund, sell, buy, sold: amount, bought, lost }.publish(&env);
        Ok(bought)
    }

    pub fn set_plan(env: Env, fund: u64, plan: Plan) -> Result<(), VaultError> {
        let mut state = load(&env, fund)?;
        state.parent.require_auth();
        plan.check(state.unlock)?;
        state.plan = plan;
        save(&env, fund, &state);
        events::PlanSet { fund }.publish(&env);
        Ok(())
    }

    /// `None` turns the agent off.
    pub fn set_agent(env: Env, fund: u64, agent: Option<Address>) -> Result<(), VaultError> {
        let mut state = load(&env, fund)?;
        state.parent.require_auth();
        state.agent = agent.clone();
        save(&env, fund, &state);
        events::AgentSet { fund, agent }.publish(&env);
        Ok(())
    }

    /// Sends everything the fund holds to `to`, as it is. Nothing is sold on the way
    /// out, so this works even if the price feed or the exchange has died.
    pub fn withdraw(env: Env, fund: u64, to: Address) -> Result<(), VaultError> {
        let mut state = load(&env, fund)?;
        state.parent.require_auth();
        if env.ledger().timestamp() < state.unlock {
            return Err(VaultError::Locked);
        }
        let units = state.holdings();
        state.set_holdings(&env, [0; 4]);
        save(&env, fund, &state);
        for (token, amount) in setup(&env).tokens.iter().zip(units) {
            if amount > 0 {
                TokenClient::new(&env, &token).transfer(
                    &env.current_contract_address(),
                    &to,
                    &amount,
                );
            }
        }
        events::Withdrawn { fund, to }.publish(&env);
        Ok(())
    }

    pub fn setup(env: Env) -> Setup {
        setup(&env)
    }

    /// How many funds there are. They are numbered from 1.
    pub fn funds(env: Env) -> u64 {
        env.storage().instance().get(&Key::Funds).unwrap_or(0)
    }

    pub fn fund(env: Env, fund: u64) -> Result<Fund, VaultError> {
        load(&env, fund)
    }

    pub fn monthly(env: Env, fund: u64, index: u32) -> Result<Monthly, VaultError> {
        load_monthly(&env, fund, index)
    }

    /// Share of the fund lost to trading in the last fund year, in millionths.
    pub fn loss_used(env: Env, fund: u64) -> Result<u32, VaultError> {
        Ok(load(&env, fund)?.loss_used(env.ledger().timestamp()))
    }
}

/// Trades and reports what really arrived, whatever the market claims. The market is
/// allowed to take `amount` of one token, once, and nothing else.
fn trade(
    env: &Env,
    setup: &Setup,
    market: &Address,
    sell: Asset,
    buy: Asset,
    amount: i128,
) -> i128 {
    let vault = env.current_contract_address();
    let sold = setup.tokens.get_unchecked(sell as u32);
    let bought = setup.tokens.get_unchecked(buy as u32);
    let balance = || TokenClient::new(env, &bought).balance(&vault);
    let had = balance();

    // Covers only the very next call.
    env.authorize_as_current_contract(vec![
        env,
        InvokerContractAuthEntry::Contract(SubContractInvocation {
            context: ContractContext {
                contract: sold.clone(),
                fn_name: symbol_short!("transfer"),
                args: (&vault, market, amount).into_val(env),
            },
            sub_invocations: Vec::new(env),
        }),
    ]);
    ExchangeClient::new(env, market).swap(&vault, &sold, &bought, &amount);
    balance() - had
}

fn fresh_prices(env: &Env, setup: &Setup, now: u64) -> Result<PerAsset, VaultError> {
    let feed = PriceFeedClient::new(env, &setup.prices);
    let mut prices = [0; 4];
    for asset in Asset::ALL {
        let quote = feed.quote(&asset);
        if quote.price <= 0 || quote.time + MAX_PRICE_AGE < now {
            return Err(VaultError::StalePrice);
        }
        prices[asset as usize] = quote.price;
    }
    Ok(prices)
}

fn setup(env: &Env) -> Setup {
    env.storage().instance().get(&Key::Setup).unwrap()
}

fn cash(env: &Env) -> TokenClient<'_> {
    TokenClient::new(env, &setup(env).tokens.get_unchecked(Asset::Cash as u32))
}

fn load(env: &Env, id: u64) -> Result<Fund, VaultError> {
    env.storage().persistent().get(&Key::Fund(id)).ok_or(VaultError::UnknownFund)
}

/// A fund that can still take money in.
fn open_fund(env: &Env, id: u64) -> Result<Fund, VaultError> {
    let fund = load(env, id)?;
    if env.ledger().timestamp() >= fund.unlock {
        return Err(VaultError::Ended);
    }
    Ok(fund)
}

/// Every change keeps the fund and its owner's account live for the network's longest
/// term, about 180 days. After that Stellar archives entries, it does not delete them:
/// the next transaction that needs one restores it. Contract code works the same way
/// but costs far more to keep, so `npm run deploy` pays for that, not each family.
fn save(env: &Env, id: u64, fund: &Fund) {
    let key = Key::Fund(id);
    let max = env.storage().max_ttl();
    env.storage().persistent().set(&key, fund);
    env.storage().persistent().extend_ttl(&key, max / 2, max);
    for contract in [fund.parent.clone(), env.current_contract_address()] {
        env.deployer().extend_ttl_for_contract_instance(contract, max / 2, max);
    }
}

fn load_monthly(env: &Env, fund: u64, index: u32) -> Result<Monthly, VaultError> {
    env.storage().persistent().get(&Key::Monthly(fund, index)).ok_or(VaultError::UnknownMonthly)
}

fn save_monthly(env: &Env, fund: u64, index: u32, monthly: &Monthly) {
    let key = Key::Monthly(fund, index);
    let max = env.storage().max_ttl();
    env.storage().persistent().set(&key, monthly);
    env.storage().persistent().extend_ttl(&key, max / 2, max);
}
