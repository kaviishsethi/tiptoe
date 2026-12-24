//! What a parent approves, and rule 2: a trade may never take the mix out of it.

use soroban_sdk::{contracttype, Vec};
use tiptoe_interfaces::{Asset, UNIT};

use crate::VaultError;

/// Shares are counted in millionths: 1_000_000 is the whole fund.
pub const WHOLE: i128 = 1_000_000;
/// Keeps the plan, and the cost of reading it, small.
pub const MAX_STAGES: u32 = 10;
/// No plan can let trading cost more than 5% a year.
pub const MAX_LOSS_CAP: u32 = 50_000;

#[contracttype]
#[derive(Clone, Debug, Eq, PartialEq)]
pub struct Range {
    pub min: u32,
    pub max: u32,
}

/// The mix allowed until `until`. Whatever is not in these three stays in cash.
#[contracttype]
#[derive(Clone, Debug, Eq, PartialEq)]
pub struct Stage {
    pub until: u64,
    pub stocks: Range,
    pub bills: Range,
    pub gold: Range,
}

#[contracttype]
#[derive(Clone, Debug, Eq, PartialEq)]
pub struct Plan {
    pub stages: Vec<Stage>,
    /// The most trading may lose in one fund year, in millionths of the fund.
    pub loss_cap: u32,
}

/// Holdings or prices, in `Asset` order.
pub type PerAsset = [i128; 4];

impl Stage {
    fn ranges(&self) -> [(Asset, &Range); 3] {
        [(Asset::Stocks, &self.stocks), (Asset::Bills, &self.bills), (Asset::Gold, &self.gold)]
    }
}

impl Plan {
    pub fn check(&self, unlock: u64) -> Result<(), VaultError> {
        let count = self.stages.len();
        if count == 0 || count > MAX_STAGES || self.loss_cap > MAX_LOSS_CAP {
            return Err(VaultError::BadPlan);
        }
        let mut last = 0;
        for stage in self.stages.iter() {
            let ranges = stage.ranges();
            let least: i128 = ranges.iter().map(|(_, r)| r.min as i128).sum();
            let ordered = ranges.iter().all(|(_, r)| r.min <= r.max && r.max as i128 <= WHOLE);
            if !ordered || least > WHOLE || stage.until <= last {
                return Err(VaultError::BadPlan);
            }
            last = stage.until;
        }
        if last < unlock {
            return Err(VaultError::BadPlan);
        }
        Ok(())
    }

    pub fn stage_at(&self, now: u64) -> Result<Stage, VaultError> {
        self.stages.iter().find(|s| now < s.until).ok_or(VaultError::PlanEnded)
    }
}

pub fn value(units: &PerAsset, prices: &PerAsset) -> i128 {
    units.iter().zip(prices).map(|(u, p)| u * p / UNIT).sum()
}

/// Every asset must end inside its range. One that the market, a gift or a new stage
/// already pushed out may stay out on the same side, as long as the trade does not
/// add to what is too high or sell what is too low.
pub fn check_mix(
    stage: &Stage,
    prices: &PerAsset,
    before: &PerAsset,
    after: &PerAsset,
) -> Result<(), VaultError> {
    let (total_before, total_after) = (value(before, prices), value(after, prices));
    for (asset, range) in stage.ranges() {
        let i = asset as usize;
        // Compared by multiplying out, so no share is rounded into its range.
        let share = |units: &PerAsset| units[i] * prices[i] / UNIT * WHOLE;
        let (low, high) = (range.min as i128, range.max as i128);

        let above = share(after) > high * total_after;
        let below = share(after) < low * total_after;
        let was_above = share(before) > high * total_before;
        let was_below = share(before) < low * total_before;

        let moved_up = after[i] > before[i];
        let moved_down = after[i] < before[i];
        if above && !(was_above && !moved_up) || below && !(was_below && !moved_down) {
            return Err(VaultError::OutsidePlan);
        }
    }
    Ok(())
}
