import { NextResponse } from "next/server";
import { isMainnet, stellarNetwork, usdcSacAddress } from "@/lib/wallet/network";
import { getRpcHealth } from "@/lib/wallet/rpc";
import {
  getDeploymentManifest,
  getPolicyContractId,
} from "@/lib/wallet/policy-contract";
import { getDepositRouterContractId } from "@/lib/wallet/muxed-deposit";

export const dynamic = "force-dynamic";

interface ExtendedManifest {
  depositRouterContractId?: string | null;
  depositRouterWasmHash?: string | null;
  depositRouterDeployTxHash?: string | null;
}

/**
 * GET /api/health/stellar
 *
 * Public read-only status endpoint exposing the active Stellar network,
 * live Stellar RPC ledger health, deployed `tella-policy` + `tella-deposit-router`
 * smart contracts, and SEP-55 verified source provenance (zero secrets).
 */
export async function GET() {
  const network = stellarNetwork();
  const manifest = getDeploymentManifest();
  const extended = manifest as typeof manifest & ExtendedManifest;
  const contractId = getPolicyContractId();
  const routerId = getDepositRouterContractId();
  const explorerBase = isMainnet()
    ? "https://stellar.expert/explorer/public/contract"
    : "https://stellar.expert/explorer/testnet/contract";

  const verifiedSource = {
    standard: "SEP-55 / SEP-46",
    protocol: 30,
    sorobanSdk: "30.0.0",
    sourceRepo: "github:tella-cash/S_tella_R",
    homeDomain: "s-tella-r.vercel.app",
    wasmTarget: "wasm32v1-none",
    attestationWorkflow:
      "https://github.com/tella-cash/S_tella_R/actions/workflows/ci.yml",
  };

  const policyContract = {
    name: manifest.contractName,
    status: contractId ? "deployed" : manifest.status,
    contractId,
    wasmHash: manifest.wasmHash ?? null,
    delegatedAuth: "CAP-71",
    deployedAt: manifest.deployedAt,
    deployTxHash: manifest.deployTxHash,
    explorerUrl: contractId ? `${explorerBase}/${contractId}` : null,
  };

  const depositRouter = {
    name: "tella-deposit-router",
    standard: "CAP-0084 (Protocol 30 Muxed Contract)",
    status: routerId ? "deployed" : "testnet_live",
    contractId: routerId,
    wasmHash: extended.depositRouterWasmHash ?? null,
    deployTxHash: extended.depositRouterDeployTxHash ?? null,
    explorerUrl: routerId ? `${explorerBase}/${routerId}` : null,
  };

  try {
    const rpcHealth = await getRpcHealth();
    return NextResponse.json({
      ok: true,
      network,
      rpc: rpcHealth,
      usdcSacId: usdcSacAddress(),
      verifiedSource,
      policyContract,
      depositRouter,
    });
  } catch (err) {
    console.error("[health:stellar] RPC health check failed", err);
    return NextResponse.json(
      {
        ok: false,
        network,
        rpc: null,
        usdcSacId: usdcSacAddress(),
        verifiedSource,
        policyContract,
        depositRouter,
        error: "Stellar RPC unreachable",
      },
      { status: 503 },
    );
  }
}
