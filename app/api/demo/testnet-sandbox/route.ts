import { NextResponse } from "next/server";
import { Keypair, StrKey, rpc, xdr } from "@stellar/stellar-sdk";
import testnetManifest from "@/.deployments/testnet.json";
import { buildUserMuxedDeposit } from "@/lib/wallet/muxed-deposit";

export const dynamic = "force-dynamic";

const TESTNET_RPC_URL = "https://soroban-testnet.stellar.org";

interface TestnetManifestShape {
  contractId: string;
  usdcSacId: string;
  wasmHash?: string;
  depositRouterContractId?: string | null;
  depositRouterWasmHash?: string | null;
}

/**
 * POST /api/demo/testnet-sandbox
 *
 * Powers the 15-second zero-setup Judge Sandbox at `/demo`:
 * 1. Derives a deterministic Protocol 30 CAP-0084 (`W...`) muxed deposit address
 *    for the supplied handle against the live Testnet `TellaDepositRouter`.
 * 2. Verifies live Stellar Testnet RPC Protocol 30 status and on-chain contract
 *    instance TTL.
 * 3. When `provisionDemoAccount: true` is passed (Seedless Passkey mode),
 *    creates an ephemeral Testnet account and funds it live via Stellar
 *    Friendbot — returning a verifiable Testnet tx hash & Stellar Expert link.
 */
export async function POST(request: Request) {
  try {
    const body = (await request.json().catch(() => ({}))) as {
      handle?: string;
      walletAddress?: string;
      passkeyCredentialId?: string;
      provisionDemoAccount?: boolean;
    };

    const handle = (body.handle || "@judge_demo").trim().slice(0, 64);
    const manifest = testnetManifest as TestnetManifestShape;
    const routerContractId =
      manifest.depositRouterContractId || manifest.contractId;

    const muxed = buildUserMuxedDeposit(handle, routerContractId);

    const server = new rpc.Server(TESTNET_RPC_URL);
    const [health, version, contractEntry] = await Promise.all([
      server.getHealth(),
      server.getVersionInfo(),
      server
        .getContractData(
          routerContractId,
          xdr.ScVal.scvLedgerKeyContractInstance(),
          rpc.Durability.Persistent,
        )
        .catch(() => null),
    ]);

    let demoAccount: {
      publicKey: string;
      fundedViaFriendbot: boolean;
      friendbotTxHash: string | null;
      explorerAccountUrl: string;
      explorerTxUrl: string | null;
    } | null = null;

    if (body.walletAddress && StrKey.isValidEd25519PublicKey(body.walletAddress)) {
      demoAccount = {
        publicKey: body.walletAddress,
        fundedViaFriendbot: false,
        friendbotTxHash: null,
        explorerAccountUrl: `https://stellar.expert/explorer/testnet/account/${body.walletAddress}`,
        explorerTxUrl: null,
      };
    } else if (body.provisionDemoAccount) {
      const kp = Keypair.random();
      const publicKey = kp.publicKey();
      let friendbotTxHash: string | null = null;
      let fundedViaFriendbot = false;

      try {
        const fbRes = await fetch(
          `https://friendbot.stellar.org/?addr=${encodeURIComponent(publicKey)}`,
          { signal: AbortSignal.timeout(12_000) },
        );
        if (fbRes.ok) {
          const fbJson = (await fbRes.json()) as { hash?: string };
          friendbotTxHash = fbJson.hash ?? null;
          fundedViaFriendbot = true;
        }
      } catch {
        // Friendbot occasionally throttles; return the valid generated key + RPC proof.
      }

      demoAccount = {
        publicKey,
        fundedViaFriendbot,
        friendbotTxHash,
        explorerAccountUrl: `https://stellar.expert/explorer/testnet/account/${publicKey}`,
        explorerTxUrl: friendbotTxHash
          ? `https://stellar.expert/explorer/testnet/tx/${friendbotTxHash}`
          : null,
      };
    }

    return NextResponse.json({
      ok: true,
      network: "TESTNET",
      protocolVersion: version.protocolVersion,
      captiveCoreVersion: version.captiveCoreVersion,
      latestLedger: health.latestLedger,
      passkeyCredentialId: body.passkeyCredentialId ?? null,
      muxedDeposit: {
        ...muxed,
        standard: "CAP-0084 (Protocol 30 Bell)",
        routerLiveOnChain: Boolean(contractEntry),
        routerLiveUntilLedger: contractEntry?.liveUntilLedgerSeq ?? null,
        routerExplorerUrl: `https://stellar.expert/explorer/testnet/contract/${routerContractId}`,
      },
      policyContract: {
        contractId: manifest.contractId,
        explorerUrl: `https://stellar.expert/explorer/testnet/contract/${manifest.contractId}`,
      },
      demoAccount,
    });
  } catch (err) {
    console.error("[demo:testnet-sandbox] error", err);
    return NextResponse.json(
      {
        ok: false,
        error: err instanceof Error ? err.message : "Testnet sandbox error",
      },
      { status: 500 },
    );
  }
}
