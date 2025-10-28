//! AssetHub资产管理合约
//! 适配AssetHub测试网的资产管理和转移功能

#![cfg_attr(not(feature = "std"), no_std)]

use frame_support::{
    dispatch::DispatchResult,
    ensure,
    traits::{Currency, ExistenceRequirement::KeepAlive, Get},
    weights::Weight,
};
use frame_system::{ensure_signed, pallet_prelude::OriginFor};
use sp_runtime::traits::{CheckedAdd, CheckedSub, Zero};
use sp_std::prelude::*;

use codec::{Decode, Encode};
use scale_info::TypeInfo;

#[derive(Encode, Decode, Clone, PartialEq, Eq, Debug, TypeInfo)]
pub struct AssetInfo {
    pub asset_id: u32,
    pub name: Vec<u8>,
    pub symbol: Vec<u8>,
    pub decimals: u8,
    pub total_supply: u128,
    pub creator: sp_runtime::AccountId32,
    pub is_frozen: bool,
    pub metadata: Vec<u8>,
}

#[frame_support::pallet]
pub mod pallet {
    use super::*;
    use frame_support::pallet_prelude::*;
    use frame_system::pallet_prelude::*;

    #[pallet::config]
    pub trait Config: frame_system::Config {
        type Event: From<Event<Self>> + IsType<<Self as frame_system::Config>::Event>;
        type Currency: Currency<Self::AccountId>;
        type AssetId: Get<u32>;
        type MaxAssets: Get<u32>;
        type MaxMetadataLength: Get<u32>;
        type AssetHubFee: Get<u128>;
    }

    #[pallet::pallet]
    pub struct Pallet<T>(PhantomData<T>);

    #[pallet::storage]
    pub type AssetRegistry<T: Config> = StorageMap<
        _,
        Twox64Concat,
        u32,
        AssetInfo,
        OptionQuery,
    >;

    #[pallet::storage]
    pub type AssetBalances<T: Config> = StorageDoubleMap<
        _,
        Twox64Concat,
        u32,
        Twox64Concat,
        T::AccountId,
        u128,
        ValueQuery,
    >;

    #[pallet::storage]
    pub type AssetApprovals<T: Config> = StorageDoubleMap<
        _,
        Twox64Concat,
        u32,
        Twox64Concat,
        T::AccountId,
        T::AccountId,
        u128,
        OptionQuery,
    >;

    #[pallet::storage]
    pub type NextAssetId<T: Config> = StorageValue<_, u32, ValueQuery>;

    #[pallet::storage]
    pub type AssetMetadata<T: Config> = StorageMap<
        _,
        Twox64Concat,
        u32,
        Vec<u8>,
        OptionQuery,
    >;

    #[pallet::event]
    #[pallet::generate_deposit(pub(super) fn deposit_event)]
    pub enum Event<T: Config> {
        AssetCreated {
            asset_id: u32,
            creator: T::AccountId,
            name: Vec<u8>,
            symbol: Vec<u8>,
            decimals: u8,
            initial_supply: u128,
        },
        AssetTransferred {
            asset_id: u32,
            from: T::AccountId,
            to: T::AccountId,
            amount: u128,
        },
        AssetApproved {
            asset_id: u32,
            owner: T::AccountId,
            spender: T::AccountId,
            amount: u128,
        },
        AssetFrozen {
            asset_id: u32,
            is_frozen: bool,
        },
        AssetMetadataUpdated {
            asset_id: u32,
            metadata: Vec<u8>,
        },
    }

    #[pallet::error]
    pub enum Error<T> {
        AssetNotFound,
        InsufficientBalance,
        InsufficientApproval,
        InvalidDecimals,
        MaxAssetsExceeded,
        MetadataTooLong,
        AssetFrozen,
        InvalidAmount,
    }

    #[pallet::call]
    impl<T: Config> Pallet<T> {
        #[pallet::weight(10_000)]
        pub fn create_asset(
            origin: OriginFor<T>,
            name: Vec<u8>,
            symbol: Vec<u8>,
            decimals: u8,
            initial_supply: u128,
        ) -> DispatchResult {
            let creator = ensure_signed(origin)?;

            ensure!(decimals <= 18, Error::<T>::InvalidDecimals);
            ensure!(
                name.len() as u32 <= T::MaxMetadataLength::get(),
                Error::<T>::MetadataTooLong
            );
            ensure!(
                symbol.len() as u32 <= T::MaxMetadataLength::get(),
                Error::<T>::MetadataTooLong
            );

            let next_id = NextAssetId::<T>::get();
            ensure!(
                next_id < T::MaxAssets::get(),
                Error::<T>::MaxAssetsExceeded
            );

            let asset_info = AssetInfo {
                asset_id: next_id,
                name: name.clone(),
                symbol: symbol.clone(),
                decimals,
                total_supply: initial_supply,
                creator: creator.clone(),
                is_frozen: false,
                metadata: vec![],
            };

            AssetRegistry::<T>::insert(next_id, asset_info);
            AssetBalances::<T>::insert(next_id, &creator, initial_supply);
            NextAssetId::<T>::put(next_id + 1);

            Self::deposit_event(Event::AssetCreated {
                asset_id: next_id,
                creator,
                name,
                symbol,
                decimals,
                initial_supply,
            });

            Ok(())
        }

        #[pallet::weight(10_000)]
        pub fn transfer(
            origin: OriginFor<T>,
            asset_id: u32,
            to: T::AccountId,
            amount: u128,
        ) -> DispatchResult {
            let from = ensure_signed(origin)?;

            ensure!(!amount.is_zero(), Error::<T>::InvalidAmount);

            let from_balance = AssetBalances::<T>::get(asset_id, &from);
            ensure!(from_balance >= amount, Error::<T>::InsufficientBalance);

            AssetBalances::<T>::insert(asset_id, &from, from_balance - amount);
            let to_balance = AssetBalances::<T>::get(asset_id, &to);
            AssetBalances::<T>::insert(asset_id, &to, to_balance + amount);

            Self::deposit_event(Event::AssetTransferred {
                asset_id,
                from,
                to,
                amount,
            });

            Ok(())
        }

        #[pallet::weight(10_000)]
        pub fn approve(
            origin: OriginFor<T>,
            asset_id: u32,
            spender: T::AccountId,
            amount: u128,
        ) -> DispatchResult {
            let owner = ensure_signed(origin)?;

            ensure!(!amount.is_zero(), Error::<T>::InvalidAmount);

            AssetApprovals::<T>::insert(asset_id, &owner, &spender, amount);

            Self::deposit_event(Event::AssetApproved {
                asset_id,
                owner,
                spender,
                amount,
            });

            Ok(())
        }

        #[pallet::weight(10_000)]
        pub fn transfer_from(
            origin: OriginFor<T>,
            asset_id: u32,
            from: T::AccountId,
            to: T::AccountId,
            amount: u128,
        ) -> DispatchResult {
            let spender = ensure_signed(origin)?;

            ensure!(!amount.is_zero(), Error::<T>::InvalidAmount);

            let allowed = AssetApprovals::<T>::get(asset_id, &from, &spender)
                .ok_or(Error::<T>::InsufficientApproval)?;
            ensure!(allowed >= amount, Error::<T>::InsufficientApproval);

            let from_balance = AssetBalances::<T>::get(asset_id, &from);
            ensure!(from_balance >= amount, Error::<T>::InsufficientBalance);

            AssetApprovals::<T>::insert(asset_id, &from, &spender, allowed - amount);
            AssetBalances::<T>::insert(asset_id, &from, from_balance - amount);
            let to_balance = AssetBalances::<T>::get(asset_id, &to);
            AssetBalances::<T>::insert(asset_id, &to, to_balance + amount);

            Self::deposit_event(Event::AssetTransferred {
                asset_id,
                from,
                to,
                amount,
            });

            Ok(())
        }

        #[pallet::weight(10_000)]
        pub fn freeze_asset(
            origin: OriginFor<T>,
            asset_id: u32,
            freeze: bool,
        ) -> DispatchResult {
            let controller = ensure_signed(origin)?;

            let asset_info = AssetRegistry::<T>::get(asset_id)
                .ok_or(Error::<T>::AssetNotFound)?;
            
            ensure!(controller == asset_info.creator, "Only asset creator can freeze");

            let mut updated_info = asset_info;
            updated_info.is_frozen = freeze;

            AssetRegistry::<T>::insert(asset_id, updated_info);

            Self::deposit_event(Event::AssetFrozen {
                asset_id,
                is_frozen: freeze,
            });

            Ok(())
        }

        #[pallet::weight(10_000)]
        pub fn update_metadata(
            origin: OriginFor<T>,
            asset_id: u32,
            metadata: Vec<u8>,
        ) -> DispatchResult {
            let controller = ensure_signed(origin)?;

            ensure!(
                metadata.len() as u32 <= T::MaxMetadataLength::get(),
                Error::<T>::MetadataTooLong
            );

            let asset_info = AssetRegistry::<T>::get(asset_id)
                .ok_or(Error::<T>::AssetNotFound)?;
            
            ensure!(controller == asset_info.creator, "Only asset creator can update metadata");

            AssetMetadata::<T>::insert(asset_id, metadata.clone());

            Self::deposit_event(Event::AssetMetadataUpdated {
                asset_id,
                metadata,
            });

            Ok(())
        }

        #[pallet::weight(10_000)]
        pub fn mint(
            origin: OriginFor<T>,
            asset_id: u32,
            to: T::AccountId,
            amount: u128,
        ) -> DispatchResult {
            let minter = ensure_signed(origin)?;

            ensure!(!amount.is_zero(), Error::<T>::InvalidAmount);

            let asset_info = AssetRegistry::<T>::get(asset_id)
                .ok_or(Error::<T>::AssetNotFound)?;
            
            ensure!(minter == asset_info.creator, "Only asset creator can mint");

            let to_balance = AssetBalances::<T>::get(asset_id, &to);
            AssetBalances::<T>::insert(asset_id, &to, to_balance + amount);

            let mut updated_info = asset_info;
            updated_info.total_supply = updated_info.total_supply
                .checked_add(&amount)
                .ok_or("Overflow")?;
            AssetRegistry::<T>::insert(asset_id, updated_info);

            Self::deposit_event(Event::AssetTransferred {
                asset_id,
                from: minter,
                to,
                amount,
            });

            Ok(())
        }

        #[pallet::weight(10_000)]
        pub fn burn(
            origin: OriginFor<T>,
            asset_id: u32,
            amount: u128,
        ) -> DispatchResult {
            let burner = ensure_signed(origin)?;

            ensure!(!amount.is_zero(), Error::<T>::InvalidAmount);

            let asset_info = AssetRegistry::<T>::get(asset_id)
                .ok_or(Error::<T>::AssetNotFound)?;
            
            ensure!(burner == asset_info.creator, "Only asset creator can burn");

            let burner_balance = AssetBalances::<T>::get(asset_id, &burner);
            ensure!(burner_balance >= amount, Error::<T>::InsufficientBalance);

            AssetBalances::<T>::insert(asset_id, &burner, burner_balance - amount);

            let mut updated_info = asset_info;
            updated_info.total_supply = updated_info.total_supply
                .checked_sub(&amount)
                .ok_or("Underflow")?;
            AssetRegistry::<T>::insert(asset_id, updated_info);

            Self::deposit_event(Event::AssetTransferred {
                asset_id,
                from: burner,
                to: sp_runtime::AccountId32::default(),
                amount,
            });

            Ok(())
        }
    }
}