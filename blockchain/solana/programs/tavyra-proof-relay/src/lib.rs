//! TAVYRA Proof Relay — Solana program (Anchor).
//!
//! DEPLOYMENT STATUS: SOURCE ONLY — not built, not deployed, no program ID
//! assigned. Mainnet deployment requires the Stage 6/7 procedure in
//! blockchain/docs/MAINNET_DEPLOYMENT.md (verifiable build, Squads
//! governance, funded deployer, independent review). The declare_id below
//! is a deterministically derived placeholder nobody controls and MUST be
//! replaced at deployment time.
use anchor_lang::prelude::*;

declare_id!("9AUMLMRy4c7XUU3hw4fw6f8PVzyC491ZhEKg6692x2mt");

/// Maximum leaves per anchored batch — mirrors the relay policy and the
/// Ethereum registry's MAX_LEAF_COUNT.
pub const MAX_LEAF_COUNT: u32 = 50;
/// Schema versions 1..=CURRENT_SCHEMA_VERSION are accepted.
pub const CURRENT_SCHEMA_VERSION: u32 = 1;

#[program]
pub mod tavyra_proof_relay {
    use super::*;

    /// One-time initialization: records admin + publisher, unpaused.
    pub fn initialize_config(ctx: Context<InitializeConfig>, publisher: Pubkey) -> Result<()> {
        let config = &mut ctx.accounts.config;
        require!(publisher != Pubkey::default(), RelayError::InvalidPublisher);
        config.admin = ctx.accounts.admin.key();
        config.publisher = publisher;
        config.paused = false;
        config.schema_version = CURRENT_SCHEMA_VERSION;
        config.initialized_at = Clock::get()?.unix_timestamp;
        config.bump = ctx.bumps.config;
        Ok(())
    }

    /// Anchor one operational batch root. Publisher-only, never when paused,
    /// never twice for the same batch id.
    pub fn anchor_batch(
        ctx: Context<AnchorBatch>,
        batch_id: [u8; 32],
        merkle_root: [u8; 32],
        schema_version: u32,
        leaf_count: u32,
    ) -> Result<()> {
        let config = &ctx.accounts.config;
        require!(!config.paused, RelayError::Paused);
        require_keys_eq!(
            ctx.accounts.publisher.key(),
            config.publisher,
            RelayError::UnauthorizedPublisher
        );
        require!(merkle_root != [0u8; 32], RelayError::EmptyRoot);
        require!(
            (1..=CURRENT_SCHEMA_VERSION).contains(&schema_version),
            RelayError::InvalidSchemaVersion
        );
        require!(
            leaf_count >= 1 && leaf_count <= MAX_LEAF_COUNT,
            RelayError::InvalidLeafCount
        );
        let batch = &mut ctx.accounts.batch;
        batch.batch_id = batch_id;
        batch.merkle_root = merkle_root;
        batch.schema_version = schema_version;
        batch.leaf_count = leaf_count;
        batch.publisher = ctx.accounts.publisher.key();
        batch.created_at = Clock::get()?.unix_timestamp;
        batch.bump = ctx.bumps.batch;
        emit!(BatchAnchored {
            batch_id,
            merkle_root,
            schema_version,
            leaf_count,
            publisher: ctx.accounts.publisher.key(),
        });
        Ok(())
    }

    /// Rotate the authorized publisher. Admin only; history is untouched.
    pub fn set_publisher(ctx: Context<SetPublisher>, publisher: Pubkey) -> Result<()> {
        require!(publisher != Pubkey::default(), RelayError::InvalidPublisher);
        ctx.accounts.config.publisher = publisher;
        emit!(PublisherUpdated {
            publisher,
            admin: ctx.accounts.admin.key(),
        });
        Ok(())
    }

    /// Pause or unpause anchoring. Admin only; reads always stay available.
    pub fn set_paused(ctx: Context<SetPaused>, paused: bool) -> Result<()> {
        ctx.accounts.config.paused = paused;
        if paused {
            emit!(ProgramPaused {
                admin: ctx.accounts.admin.key(),
            });
        } else {
            emit!(ProgramUnpaused {
                admin: ctx.accounts.admin.key(),
            });
        }
        Ok(())
    }
}

#[derive(Accounts)]
pub struct InitializeConfig<'info> {
    #[account(
        init,
        payer = admin,
        space = 8 + Config::SIZE,
        seeds = [b"config"],
        bump
    )]
    pub config: Account<'info, Config>,
    #[account(mut)]
    pub admin: Signer<'info>,
    pub system_program: Program<'info, System>,
}

#[derive(Accounts)]
#[instruction(batch_id: [u8; 32])]
pub struct AnchorBatch<'info> {
    #[account(
        init,
        payer = publisher,
        space = 8 + Batch::SIZE,
        seeds = [b"batch", batch_id.as_ref()],
        bump
    )]
    pub batch: Account<'info, Batch>,
    pub config: Account<'info, Config>,
    #[account(mut)]
    pub publisher: Signer<'info>,
    pub system_program: Program<'info, System>,
}

#[derive(Accounts)]
pub struct SetPublisher<'info> {
    #[account(mut, has_one = admin)]
    pub config: Account<'info, Config>,
    pub admin: Signer<'info>,
}

#[derive(Accounts)]
pub struct SetPaused<'info> {
    #[account(mut, has_one = admin)]
    pub config: Account<'info, Config>,
    pub admin: Signer<'info>,
}

#[account]
pub struct Config {
    pub admin: Pubkey,
    pub publisher: Pubkey,
    pub paused: bool,
    pub schema_version: u32,
    pub initialized_at: i64,
    pub bump: u8,
}

impl Config {
    pub const SIZE: usize = 32 + 32 + 1 + 4 + 8 + 1;
}

#[account]
pub struct Batch {
    pub batch_id: [u8; 32],
    pub merkle_root: [u8; 32],
    pub schema_version: u32,
    pub leaf_count: u32,
    pub publisher: Pubkey,
    pub created_at: i64,
    pub bump: u8,
}

impl Batch {
    pub const SIZE: usize = 32 + 32 + 4 + 4 + 32 + 8 + 1;
}

#[event]
pub struct BatchAnchored {
    pub batch_id: [u8; 32],
    pub merkle_root: [u8; 32],
    pub schema_version: u32,
    pub leaf_count: u32,
    pub publisher: Pubkey,
}

#[event]
pub struct PublisherUpdated {
    pub publisher: Pubkey,
    pub admin: Pubkey,
}

#[event]
pub struct ProgramPaused {
    pub admin: Pubkey,
}

#[event]
pub struct ProgramUnpaused {
    pub admin: Pubkey,
}

#[error_code]
pub enum RelayError {
    #[msg("Publisher must not be the default public key")]
    InvalidPublisher,
    #[msg("Program is paused")]
    Paused,
    #[msg("Signer is not the authorized publisher")]
    UnauthorizedPublisher,
    #[msg("Merkle root must not be empty")]
    EmptyRoot,
    #[msg("Unsupported schema version")]
    InvalidSchemaVersion,
    #[msg("Leaf count out of range 1..=50")]
    InvalidLeafCount,
}
