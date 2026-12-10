//! Golden vectors shared with the TypeScript engine and the Solidity tests.

use tavyra_proof_hashing::{
    build_layers, canonicalize, get_proof, hash_leaf, tree_root, verify_proof,
};

const CANONICAL: [&str; 3] = [
    "{\"kind\":\"CaseSubmitted\",\"ref\":\"TAV-2026-0419\",\"schema\":\"1.0.0\"}",
    "{\"by\":\"VERA\",\"kind\":\"EvidenceVerified\",\"ref\":\"TAV-2026-0419\",\"schema\":\"1.0.0\"}",
    "{\"by\":\"cmd-7\",\"kind\":\"ActionApproved\",\"ref\":\"TAV-2026-0419\",\"schema\":\"1.0.0\"}",
];

const SALTS: [&str; 3] = [
    "000102030405060708090a0b0c0d0e0f101112131415161718191a1b1c1d1e1f",
    "ffeeddccbbaa99887766554433221100ffeeddccbbaa99887766554433221100",
    "5a5a5a5a5a5a5a5a5a5a5a5a5a5a5a5a5a5a5a5a5a5a5a5a5a5a5a5a5a5a5a5a",
];

const LEAVES: [&str; 3] = [
    "9ba572933c69344b2d83fc9c829142d9c26294990f7f64259e187ab0fcdad419",
    "9b4700c9c5fd930ad5038a544a02ae54b104199389e92f81d17140b5f6fde279",
    "e2cf6b63d50cb135e484059e095e329ba442bd0610538f11b8d9218fab33fcd5",
];

const ROOT: &str = "a75fee2d71537b0c34dea7822e201a715e70f246a6404f1f28273afee1299ca2";

fn salt(hex: &str) -> [u8; 32] {
    let bytes = hex::decode(hex).expect("hex salt");
    let mut out = [0u8; 32];
    out.copy_from_slice(&bytes);
    out
}

#[test]
fn golden_canonicalization() {
    let payloads = [
        serde_json::json!({"kind": "CaseSubmitted", "ref": "TAV-2026-0419", "schema": "1.0.0"}),
        serde_json::json!({"kind": "EvidenceVerified", "ref": "TAV-2026-0419", "by": "VERA", "schema": "1.0.0"}),
        serde_json::json!({"kind": "ActionApproved", "ref": "TAV-2026-0419", "by": "cmd-7", "schema": "1.0.0"}),
    ];
    for (payload, expected) in payloads.iter().zip(CANONICAL.iter()) {
        assert_eq!(&canonicalize(payload), expected);
    }
}

#[test]
fn golden_leaf_commitments() {
    for index in 0..3 {
        let leaf = hash_leaf("1.0.0", &salt(SALTS[index]), CANONICAL[index]);
        assert_eq!(hex::encode(leaf), LEAVES[index]);
    }
}

#[test]
fn golden_root_and_proofs() {
    let leaves: Vec<[u8; 32]> = LEAVES
        .iter()
        .map(|hex_leaf| {
            let bytes = hex::decode(hex_leaf).expect("hex leaf");
            let mut out = [0u8; 32];
            out.copy_from_slice(&bytes);
            out
        })
        .collect();
    let layers = build_layers(&leaves);
    assert_eq!(hex::encode(tree_root(&layers)), ROOT);
    let proof0 = get_proof(&layers, 0);
    assert_eq!(hex::encode(proof0[0].sibling), LEAVES[1]);
    assert!(!proof0[0].sibling_is_left);
    assert_eq!(hex::encode(proof0[1].sibling), "e769a2a808e5588d3f5c936c1919b32f09ca2c6e9059b7b9574308a711b731b2");
    let proof2 = get_proof(&layers, 2);
    assert_eq!(hex::encode(proof2[0].sibling), LEAVES[2]);
    assert!(proof2[1].sibling_is_left);
    assert!(verify_proof(&leaves[0], &proof0, &tree_root(&layers)));
    assert!(verify_proof(&leaves[2], &proof2, &tree_root(&layers)));
}
