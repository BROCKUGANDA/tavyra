// SPDX-License-Identifier: MIT
pragma solidity 0.8.24;

import { AccessControl } from "@openzeppelin/contracts/access/AccessControl.sol";
import { Pausable } from "@openzeppelin/contracts/utils/Pausable.sol";

/**
 * @title TavyraProofRelayRegistry
 * @notice Append-only registry of TAVYRA Proof Relay batch anchors on Ethereum.
 * @dev Minimal non-upgradeable design. Publishers anchor Merkle roots of
 *      Solana operational batches (daily checkpoints and milestones).
 *      Only opaque batch ids and roots are stored — never case references,
 *      personal data, salts or payloads. Pause halts new anchors; history
 *      always remains readable.
 */
contract TavyraProofRelayRegistry is AccessControl, Pausable {
    bytes32 public constant PUBLISHER_ROLE = keccak256("PUBLISHER_ROLE");

    /// @notice Maximum leaves per anchored batch (matches relay policy).
    uint32 public constant MAX_LEAF_COUNT = 50;

    struct BatchAnchor {
        bytes32 merkleRoot;
        uint32 schemaVersion;
        uint32 leafCount;
        uint64 anchoredAt;
        address publisher;
        bool exists;
    }

    mapping(bytes32 => BatchAnchor) private _batches;

    event BatchAnchored(
        bytes32 indexed batchId,
        bytes32 indexed merkleRoot,
        uint32 schemaVersion,
        uint32 leafCount,
        address indexed publisher
    );
    event PublisherUpdated(address indexed account, bool enabled, address indexed admin);
    event RegistryPaused(address indexed admin);
    event RegistryUnpaused(address indexed admin);

    error EmptyRoot();
    error InvalidSchemaVersion();
    error InvalidLeafCount();
    error DuplicateBatch();
    error BatchNotFound();

    constructor(address admin) {
        if (admin == address(0)) revert();
        _grantRole(DEFAULT_ADMIN_ROLE, admin);
    }

    /**
     * @notice Anchor a batch root. Callable only by publishers, never when paused.
     * @dev Reverts on duplicates — published roots can never be overwritten.
     */
    function anchorBatch(
        bytes32 batchId,
        bytes32 merkleRoot,
        uint32 schemaVersion,
        uint32 leafCount
    ) external onlyRole(PUBLISHER_ROLE) whenNotPaused {
        if (merkleRoot == bytes32(0)) revert EmptyRoot();
        if (schemaVersion == 0) revert InvalidSchemaVersion();
        if (leafCount == 0 || leafCount > MAX_LEAF_COUNT) revert InvalidLeafCount();
        if (_batches[batchId].exists) revert DuplicateBatch();
        _batches[batchId] = BatchAnchor({
            merkleRoot: merkleRoot,
            schemaVersion: schemaVersion,
            leafCount: leafCount,
            anchoredAt: uint64(block.timestamp),
            publisher: msg.sender,
            exists: true
        });
        emit BatchAnchored(batchId, merkleRoot, schemaVersion, leafCount, msg.sender);
    }

    function getBatch(bytes32 batchId) external view returns (BatchAnchor memory anchor) {
        anchor = _batches[batchId];
        if (!anchor.exists) revert BatchNotFound();
    }

    function batchExists(bytes32 batchId) external view returns (bool) {
        return _batches[batchId].exists;
    }

    function setPublisher(address account, bool enabled) external onlyRole(DEFAULT_ADMIN_ROLE) {
        if (enabled) {
            _grantRole(PUBLISHER_ROLE, account);
        } else {
            _revokeRole(PUBLISHER_ROLE, account);
        }
        emit PublisherUpdated(account, enabled, msg.sender);
    }

    function pause() external onlyRole(DEFAULT_ADMIN_ROLE) {
        _pause();
        emit RegistryPaused(msg.sender);
    }

    function unpause() external onlyRole(DEFAULT_ADMIN_ROLE) {
        _unpause();
        emit RegistryUnpaused(msg.sender);
    }
}
