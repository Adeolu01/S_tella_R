/**
 * Verifies `.deployments/testnet.json` and `.deployments/mainnet.json` schema,
 * Stellar `C...` StrKeys, and (with `--live`) live on-chain presence via Stellar RPC.
 *
 * Usage:
 *   npx tsx scripts/verify-deployments.ts
 *   npx tsx scripts/verify-deployments.ts --live
 */

import { StrKey, rpc, xdr } from "@stellar/stellar-sdk";
import testnetManifest from "@/.deployments/testnet.json";
import mainnetManifest from "@/.deployments/mainnet.json";
import type { DeploymentManifest } from "@/lib/wallet/policy-contract";

const LIVE = process.argv.includes("--live");

interface ExtendedDeploymentManifest extends DeploymentManifest {
  depositRouterContractId?: string | null;
}

async function checkManifest(
  name: string,
  manifest: ExtendedDeploymentManifest,
  rpcUrl: string | null,
): Promise<void> {
  if (!StrKey.isValidContract(manifest.usdcSacId)) {
    throw new Error(`${name}: invalid usdcSacId "${manifest.usdcSacId}"`);
  }

  if (!manifest.contractId) {
    if (manifest.status !== "pending_deploy") {
      throw new Error(
        `${name}: empty contractId must have status "pending_deploy" (got "${manifest.status}")`,
      );
    }
    console.log(`[verify] ${name}: pending_deploy (honest manifest OK)`);
    return;
  }

  if (!StrKey.isValidContract(manifest.contractId)) {
    throw new Error(`${name}: invalid contractId "${manifest.contractId}"`);
  }

  console.log(`[verify] ${name}: valid tella-policy StrKey ${manifest.contractId}`);

  if (manifest.depositRouterContractId) {
    if (!StrKey.isValidContract(manifest.depositRouterContractId)) {
      throw new Error(
        `${name}: invalid depositRouterContractId "${manifest.depositRouterContractId}"`,
      );
    }
    console.log(
      `[verify] ${name}: valid tella-deposit-router StrKey ${manifest.depositRouterContractId}`,
    );
  }

  if (LIVE && rpcUrl) {
    const server = new rpc.Server(rpcUrl);
    const entry = await server.getContractData(
      manifest.contractId,
      xdr.ScVal.scvLedgerKeyContractInstance(),
      rpc.Durability.Persistent,
    );
    console.log(
      `[verify] ${name}: LIVE ON-CHAIN CONFIRMED at ledger ${entry.lastModifiedLedgerSeq} (TTL=${entry.liveUntilLedgerSeq})`,
    );
    if (manifest.depositRouterContractId) {
      const routerEntry = await server.getContractData(
        manifest.depositRouterContractId,
        xdr.ScVal.scvLedgerKeyContractInstance(),
        rpc.Durability.Persistent,
      );
      console.log(
        `[verify] ${name}: ROUTER LIVE ON-CHAIN CONFIRMED at ledger ${routerEntry.lastModifiedLedgerSeq} (TTL=${routerEntry.liveUntilLedgerSeq})`,
      );
    }
  }
}

async function main() {
  await checkManifest(
    "testnet",
    testnetManifest as DeploymentManifest,
    "https://soroban-testnet.stellar.org",
  );
  await checkManifest(
    "mainnet",
    mainnetManifest as DeploymentManifest,
    process.env.STELLAR_RPC_URL?.trim() || null,
  );
  console.log("[verify] all deployment manifests valid");
}

main().catch((err) => {
  console.error("[verify] FAILED:", err);
  process.exit(1);
});
