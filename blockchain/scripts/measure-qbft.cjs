// Run from the repository root. Only the local four-validator development network is eligible.
const { ethers } = require("ethers");
const { createHmac, randomBytes } = require("node:crypto");
const { writeFileSync, mkdirSync } = require("node:fs");
const assert = require("node:assert/strict");
const artifact = require("../artifacts/contracts/ConsentAuditRegistry.sol/ConsentAuditRegistry.json");
const path = "tests/results/qbft.json";
const provider = new ethers.JsonRpcProvider("http://127.0.0.1:8545", undefined,
    { batchMaxCount: 1, cacheTimeout: -1, pollingInterval: 200 });
async function main() {
    assert.equal(process.argv[2], "--local-demo");
    const rpc = (method, params = []) => provider.send(method, params);
    const chainId = Number(await rpc("eth_chainId"));
    const validators = await rpc("qbft_getValidatorsByBlockNumber", ["latest"]);
    assert.equal(chainId, 1337);
    assert.equal(validators.length, 4);
    const signer = new ethers.Wallet(process.env.DEPLOYER_PRIVATE_KEY, provider);
    assert.equal(signer.address.toLowerCase(), "0xf39fd6e51aad88f6f4ce6ab8827279cfffb92266");
    const options = { type: 0, gasPrice: 1000000000n };
    const contract = await new ethers.ContractFactory(artifact.abi, artifact.bytecode, signer)
        .deploy(signer.address, options);
    const deployed = await contract.deploymentTransaction().wait(1, 120000);
    const address = await contract.getAddress();
    assert.equal(await contract.writer(), signer.address);
    const record = { startedAt: new Date().toISOString(), chainId, validators: validators.length,
        peers: Number(await rpc("net_peerCount")), client: await rpc("web3_clientVersion"),
        address, deployment: deployed.hash, block: deployed.blockNumber, samples: [] };
    mkdirSync("tests/results", { recursive: true });
    const save = () => writeFileSync(path, JSON.stringify(record, null, 2) + "\n");
    save();
    console.log("Deployed", address, deployed.hash);
    const secret = randomBytes(32);
    const mac = text => "0x" + createHmac("sha256", secret).update(text).digest("hex");
    for (let i = 0; i < 12; i++) {
        const type = i % 4;
        const key = mac("event|" + i), ref = mac("ref|" + i), digest = mac("payload|" + i);
        const begin = performance.now();
        const tx = await contract.recordEvent(key, type, ref, digest, options);
        const mined = await tx.wait(1, 120000);
        const confirmationMs = performance.now() - begin;
        const check = async (t, r, h) => {
            const start = performance.now();
            const data = await contract.getAuditRecord(key);
            const match = data[0] && Number(data[1]) === t && data[2] === r && data[3] === h;
            return { match, ms: +(performance.now() - start).toFixed(3) };
        };
        const sample = { type, tx: tx.hash, block: mined.blockNumber, gas: Number(mined.gasUsed),
            confirmationMs: +confirmationMs.toFixed(3), valid: await check(type,ref,digest),
            alteredHash: await check(type,ref,mac("changed|" + i)),
            alteredReference: await check(type,mac("other|" + i),digest),
            alteredType: await check((type+1)%4,ref,digest) };
        record.samples.push(sample);
        save();
        assert.ok(sample.valid.match && !sample.alteredHash.match && !sample.alteredReference.match && !sample.alteredType.match);
    }
    console.log("Verified",record.samples.length,"anchors and 36 altered comparisons");
}
main().catch(e => { console.error(e.code || e.name, e.shortMessage || "Local QBFT check failed"); process.exitCode = 1; })
    .finally(() => provider.destroy());
