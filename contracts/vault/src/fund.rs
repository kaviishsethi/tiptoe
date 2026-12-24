//! One child's fund, and the two running totals kept with it: money put in by year,
//! and value lost to trading.

use soroban_sdk::{contracttype, Address, Env, Vec};
use tiptoe_interfaces::Asset;

use crate::plan::{PerAsset, Plan, WHOLE};
use crate::VaultError;

/// 365.25 days, so the loss window is never shorter than the 365 days promised.
pub const YEAR: u64 = 31_557_600;
/// Demo funds live a year each minute. These are the only two lengths there are.
pub const DEMO_YEAR: u64 = 60;
/// Also bounds how much history a fund can store.
pub const MAX_YEARS: u64 = 30;
/// Losses are dated by month, and gifts are monthly.
pub const MONTHS: u64 = 12;

/// Share of the fund lost to trading in one month.
#[contracttype]
#[derive(Clone, Debug, Eq, PartialEq)]
pub struct Loss {
    pub month: u64,
    pub share: u32,
}

#[contracttype]
#[derive(Clone, Debug, Eq, PartialEq)]
pub struct Fund {
    pub parent: Address,
    pub agent: Option<Address>,
    /// A sped-up fund. Set once, at creation.
    pub demo: bool,
    pub created: u64,
    pub unlock: u64,
    pub plan: Plan,
    /// What this fund owns, in `Asset` order. The vault's token balances are never
    /// used for this: they mix every fund together.
    pub units: Vec<i128>,
    /// Total put in by the end of each fund year so far. This is the footprint chart.
    pub put_in: Vec<i128>,
    pub losses: Vec<Loss>,
    /// How many monthly gifts have ever been set up; they are numbered from 0.
    pub monthlies: u32,
}

#[contracttype]
#[derive(Clone, Debug, Eq, PartialEq)]
pub struct Monthly {
    pub from: Address,
    pub amount: i128,
    pub next_due: u64,
}

pub fn year(demo: bool) -> u64 {
    if demo {
        DEMO_YEAR
    } else {
        YEAR
    }
}

impl Fund {
    pub fn year(&self) -> u64 {
        year(self.demo)
    }

    pub fn month(&self) -> u64 {
        self.year() / MONTHS
    }

    pub fn holdings(&self) -> PerAsset {
        Asset::ALL.map(|a| self.units.get_unchecked(a as u32))
    }

    pub fn set_holdings(&mut self, env: &Env, units: PerAsset) {
        self.units = Vec::from_array(env, units);
    }

    /// Records test dollars that have just arrived.
    pub fn credit(&mut self, env: &Env, now: u64, amount: i128) {
        let mut units = self.holdings();
        units[Asset::Cash as usize] += amount;
        self.set_holdings(env, units);

        let this_year = ((now - self.created) / self.year()) as u32;
        let so_far = self.put_in.last().unwrap_or(0);
        while self.put_in.len() <= this_year {
            self.put_in.push_back(so_far);
        }
        self.put_in.set(this_year, so_far + amount);
    }

    /// Share of the fund lost to trading in the last year. A month counts until all
    /// of it is over a year old, so a loss is never forgotten early.
    pub fn loss_used(&self, now: u64) -> u32 {
        self.recent_losses(now).map(|loss| loss.share).sum()
    }

    fn recent_losses(&self, now: u64) -> impl Iterator<Item = Loss> {
        let (month, year) = (self.month(), self.year());
        self.losses.iter().filter(move |loss| (loss.month + 1) * month + year > now)
    }

    /// Rule 4. Each loss is a share of what the fund held at that moment, rounded up,
    /// so money added later cannot make room for more: whatever is paid in, trading
    /// alone always leaves at least (1 - cap) of the fund.
    pub fn add_loss(
        &mut self,
        env: &Env,
        now: u64,
        lost: i128,
        total: i128,
    ) -> Result<(), VaultError> {
        if lost <= 0 {
            return Ok(());
        }
        let share = ((lost * WHOLE + total - 1) / total) as u32;
        if self.loss_used(now) + share > self.plan.loss_cap {
            return Err(VaultError::LossCap);
        }
        let this_month = now / self.month();
        let mut kept = Vec::new(env);
        let mut added = false;
        for mut loss in self.recent_losses(now) {
            if loss.month == this_month {
                loss.share += share;
                added = true;
            }
            kept.push_back(loss);
        }
        if !added {
            kept.push_back(Loss { month: this_month, share });
        }
        self.losses = kept;
        Ok(())
    }
}
