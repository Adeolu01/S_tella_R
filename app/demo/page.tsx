import type { Metadata } from "next";
import { Navbar } from "@/components/layout/navbar";
import { Footer } from "@/components/layout/footer";
import { DemoClient } from "@/app/demo/demo-client";
import mainnetManifest from "@/.deployments/mainnet.json";
import testnetManifest from "@/.deployments/testnet.json";

export const metadata: Metadata = {
  title: "Protocol 30 Interactive Sandbox — Tella Stellar",
  description:
    "Test Tella's Protocol 30 CAP-0084 muxed deposit router, SEP-55 verified builds, Varial / MetaMask Stellar wallet connect, and seedless WebAuthn passkeys in 15 seconds.",
};

interface ManifestWithRouter {
  contractId: string;
  wasmHash?: string;
  depositRouterContractId?: string | null;
}

export default function DemoPage() {
  const mainnet = mainnetManifest as ManifestWithRouter;
  const testnet = testnetManifest as ManifestWithRouter;

  return (
    <>
      <Navbar />
      <main className="min-h-screen bg-[#E6EEFF]/60">
        <DemoClient
          mainnetPolicyContractId={mainnet.contractId}
          testnetPolicyContractId={testnet.contractId}
          testnetRouterContractId={testnet.depositRouterContractId ?? null}
          mainnetWasmHash={mainnet.wasmHash ?? null}
        />
      </main>
      <Footer />
    </>
  );
}
