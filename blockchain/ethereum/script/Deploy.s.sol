// SPDX-License-Identifier: MIT
pragma solidity 0.8.24;

import { Script } from "forge-std/Script.sol";
import { TavyraProofRelayRegistry } from "../contracts/TavyraProofRelayRegistry.sol";

/**
 * @notice Deployment script — testnet and mainnet alike.
 * @dev Usage: forge script script/Deploy.s.sol:Deploy --rpc-url $RPC_URL --broadcast --verify
 *      The ADMIN address must be a Safe multisig on mainnet. The deployer key
 *      must NEVER be a production publisher key.
 */
contract Deploy is Script {
    function run() external returns (TavyraProofRelayRegistry registry) {
        address admin = vm.envAddress("TAVYRA_ADMIN_SAFE");
        address publisher = vm.envAddress("TAVYRA_PUBLISHER");
        require(admin != address(0), "TAVYRA_ADMIN_SAFE unset");
        require(publisher != address(0), "TAVYRA_PUBLISHER unset");
        vm.startBroadcast();
        registry = new TavyraProofRelayRegistry(admin);
        registry.setPublisher(publisher, true);
        vm.stopBroadcast();
    }
}
