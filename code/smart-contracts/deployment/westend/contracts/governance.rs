use ink::prelude::*;
use scale::{Decode, Encode};

#[derive(Debug, Clone, PartialEq, Eq, Encode, Decode)]
#[cfg_attr(feature = "std", derive(scale_info::TypeInfo))]
pub struct AdminConfig {
    pub admins: Vec<AccountId>,
    pub emergency_threshold: u8,
    pub proposal_threshold: Balance,
    pub voting_period: u32,
}

impl Default for AdminConfig {
    fn default() -> Self {
        Self {
            admins: Vec::new(),
            emergency_threshold: 2,
            proposal_threshold: 1000000000000000000, // 1 WND
            voting_period: 50400, // 7 days in blocks (assuming 12s blocks)
        }
    }
}

#[derive(Debug, Clone, PartialEq, Eq, Encode, Decode)]
#[cfg_attr(feature = "std", derive(scale_info::TypeInfo))]
pub struct Proposal {
    pub proposal_id: Hash,
    pub proposer: AccountId,
    pub proposal_type: String,
    pub description: String,
    pub target_function: String,
    pub parameters: Vec<u8>,
    pub created_at: u32,
    pub votes_for: u32,
    pub votes_against: u32,
    pub status: ProposalStatus,
}

#[derive(Debug, Clone, PartialEq, Eq, Encode, Decode)]
#[cfg_attr(feature = "std", derive(scale_info::TypeInfo))]
pub enum ProposalStatus {
    Pending,
    Approved,
    Rejected,
    Executed,
}

#[derive(Debug, Clone, PartialEq, Eq, Encode, Decode)]
#[cfg_attr(feature = "std", derive(scale_info::TypeInfo))]
pub struct GovernanceInfo {
    pub admin_count: u32,
    pub proposal_count: u32,
    pub active_proposals: u32,
    pub last_proposal_id: Option<Hash>,
}

impl Proposal {
    pub fn new(
        proposal_id: Hash,
        proposer: AccountId,
        proposal_type: String,
        description: String,
        target_function: String,
        parameters: Vec<u8>,
    ) -> Self {
        Self {
            proposal_id,
            proposer,
            proposal_type,
            description,
            target_function,
            parameters,
            created_at: 0, // Will be set by contract
            votes_for: 0,
            votes_against: 0,
            status: ProposalStatus::Pending,
        }
    }
}

#[derive(Debug, Clone, PartialEq, Eq, Encode, Decode)]
#[cfg_attr(feature = "std", derive(scale_info::TypeInfo))]
pub enum GovernanceError {
    Unauthorized,
    ProposalNotFound,
    ProposalAlreadyExecuted,
    VotingPeriodExpired,
    InsufficientVotes,
    InvalidProposal,
}

pub struct GovernanceManager {
    admin_config: AdminConfig,
    proposals: ink::storage::Mapping<Hash, Proposal>,
    votes: ink::storage::Mapping<(Hash, AccountId), bool>,
    proposal_count: u32,
}

impl GovernanceManager {
    pub fn new(admin_config: AdminConfig) -> Self {
        Self {
            admin_config,
            proposals: ink::storage::Mapping::new(),
            votes: ink::storage::Mapping::new(),
            proposal_count: 0,
        }
    }

    pub fn is_admin(&self, account: AccountId) -> bool {
        self.admin_config.admins.contains(&account)
    }

    pub fn create_proposal(&mut self, mut proposal: Proposal) -> Result<(), GovernanceError> {
        // Set creation time
        proposal.created_at = ink::env::block_number();
        
        // Store proposal
        self.proposals.insert(proposal.proposal_id, &proposal);
        self.proposal_count += 1;
        
        Ok(())
    }

    pub fn vote(&mut self, proposal_id: Hash, voter: AccountId, vote: bool) -> Result<(), GovernanceError> {
        // Check if proposal exists
        let mut proposal = self.proposals.get(&proposal_id)
            .ok_or(GovernanceError::ProposalNotFound)?;

        // Check if voting period is still active
        let current_block = ink::env::block_number();
        if current_block > proposal.created_at + self.admin_config.voting_period {
            return Err(GovernanceError::VotingPeriodExpired);
        }

        // Check if proposal is still pending
        if proposal.status != ProposalStatus::Pending {
            return Err(GovernanceError::ProposalAlreadyExecuted);
        }

        // Record vote
        self.votes.insert((proposal_id, voter), &vote);

        // Update vote counts
        if vote {
            proposal.votes_for += 1;
        } else {
            proposal.votes_against += 1;
        }

        // Update proposal
        self.proposals.insert(proposal_id, &proposal);

        Ok(())
    }

    pub fn execute_proposal(&mut self, proposal_id: Hash) -> Result<(), GovernanceError> {
        let mut proposal = self.proposals.get(&proposal_id)
            .ok_or(GovernanceError::ProposalNotFound)?;

        // Check if proposal is still pending
        if proposal.status != ProposalStatus::Pending {
            return Err(GovernanceError::ProposalAlreadyExecuted);
        }

        // Check if voting period has expired
        let current_block = ink::env::block_number();
        if current_block <= proposal.created_at + self.admin_config.voting_period {
            return Err(GovernanceError::VotingPeriodExpired);
        }

        // Check if enough votes for approval
        let total_votes = proposal.votes_for + proposal.votes_against;
        let required_votes = (self.admin_config.admins.len() as u32 + 1) / 2;
        
        if total_votes < required_votes {
            return Err(GovernanceError::InsufficientVotes);
        }

        if proposal.votes_for > proposal.votes_against {
            proposal.status = ProposalStatus::Approved;
        } else {
            proposal.status = ProposalStatus::Rejected;
        }

        // Update proposal
        self.proposals.insert(proposal_id, &proposal);

        Ok(())
    }

    pub fn get_proposal(&self, proposal_id: Hash) -> Option<Proposal> {
        self.proposals.get(&proposal_id)
    }

    pub fn get_info(&self) -> GovernanceInfo {
        let mut active_proposals = 0;
        
        // Count active proposals (this is a simplified version)
        // In a real implementation, you'd iterate through all proposals
        // For now, we'll just use proposal_count as an approximation
        
        GovernanceInfo {
            admin_count: self.admin_config.admins.len() as u32,
            proposal_count: self.proposal_count,
            active_proposals,
            last_proposal_id: None, // Would need to track this
        }
    }
}

#[cfg(test)]
mod tests {
    use super::*;

    #[test]
    fn test_admin_config() {
        let config = AdminConfig::default();
        assert_eq!(config.emergency_threshold, 2);
        assert_eq!(config.proposal_threshold, 1000000000000000000);
    }

    #[test]
    fn test_proposal_creation() {
        let proposal_id = Hash::from([0x01; 32]);
        let proposer = AccountId::from([0x02; 32]);
        
        let proposal = Proposal::new(
            proposal_id,
            proposer,
            "parameter_change".to_string(),
            "Change parameter value".to_string(),
            "set_parameter".to_string(),
            vec![0x01, 0x02, 0x03],
        );

        assert_eq!(proposal.proposal_id, proposal_id);
        assert_eq!(proposal.proposer, proposer);
        assert_eq!(proposal.status, ProposalStatus::Pending);
    }
}