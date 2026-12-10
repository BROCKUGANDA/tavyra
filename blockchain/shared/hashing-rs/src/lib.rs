//! TAVYRA Proof Relay — shared hashing engine (Rust side).
//!
//! Must reproduce the TypeScript engine byte-for-byte:
//! leaf = SHA256(0x00 || schema_version || salt || canonical_payload)
//! parent = SHA256(0x01 || left || right), odd layers duplicate the last node.

use sha2::{Digest, Sha256};

/// Minimal RFC 8785 canonicalization for the relay's payload shapes.
/// Objects: UTF-16-code-unit sorted keys, no whitespace. Numbers: integers
/// plain, floats shortest round-trip. Strings: JSON escapes + \u00xx controls.
pub fn canonicalize(value: &serde_json::Value) -> String {
    match value {
        serde_json::Value::Null => "null".to_string(),
        serde_json::Value::Bool(true) => "true".to_string(),
        serde_json::Value::Bool(false) => "false".to_string(),
        serde_json::Value::Number(number) => canonical_number(number),
        serde_json::Value::String(text) => escape_string(text),
        serde_json::Value::Array(items) => {
            let parts: Vec<String> = items.iter().map(canonicalize).collect();
            format!("[{}]", parts.join(","))
        }
        serde_json::Value::Object(map) => {
            let mut keys: Vec<&String> = map.keys().collect();
            keys.sort_by(|a, b| utf16_compare(a, b));
            let parts: Vec<String> = keys
                .iter()
                .map(|key| format!("{}:{}", escape_string(key), canonicalize(&map[*key])))
                .collect();
            format!("{{{}}}", parts.join(","))
        }
    }
}

fn utf16_compare(a: &str, b: &str) -> std::cmp::Ordering {
    let mut a_units = a.encode_utf16();
    let mut b_units = b.encode_utf16();
    loop {
        match (a_units.next(), b_units.next()) {
            (Some(x), Some(y)) => {
                if x != y {
                    return x.cmp(&y);
                }
            }
            (Some(_), None) => return std::cmp::Ordering::Greater,
            (None, Some(_)) => return std::cmp::Ordering::Less,
            (None, None) => return std::cmp::Ordering::Equal,
        }
    }
}

fn escape_string(text: &str) -> String {
    let mut out = String::with_capacity(text.len() + 2);
    out.push('"');
    for unit in text.encode_utf16() {
        match unit {
            0x22 => out.push_str("\\\""),
            0x5C => out.push_str("\\\\"),
            0x08 => out.push_str("\\b"),
            0x0C => out.push_str("\\f"),
            0x0A => out.push_str("\\n"),
            0x0D => out.push_str("\\r"),
            0x09 => out.push_str("\\t"),
            0x00..=0x1F => out.push_str(&format!("\\u{unit:04x}")),
            _ => {
                if let Some(ch) = char::from_u32(unit as u32) {
                    out.push(ch);
                } else {
                    // Lone surrogate: escape the unit itself.
                    out.push_str(&format!("\\u{unit:04x}"));
                }
            }
        }
    }
    out.push('"');
    out
}

fn canonical_number(number: &serde_json::Number) -> String {
    if let Some(integer) = number.as_i64() {
        return integer.to_string();
    }
    if let Some(unsigned) = number.as_u64() {
        return unsigned.to_string();
    }
    let float = number.as_f64().expect("number must be finite");
    if !float.is_finite() {
        panic!("non-finite numbers cannot be canonicalized");
    }
    if float.fract() == 0.0 && float.abs() < 1e21 {
        return format!("{}", float as i64);
    }
    let mut text = format!("{:?}", float);
    if text.contains('e') || text.contains('E') {
        text = text.to_lowercase().replace('e', "e+").replace("e+-", "e-");
        if text.contains("e+.") || text.contains("e-.") {
            text = text.replace("e+.", "e+0.").replace("e-.", "e-0.");
        }
    }
    text
}

/// leaf = SHA256(0x00 || schema_version || salt || canonical_payload).
pub fn hash_leaf(schema_version: &str, salt: &[u8; 32], canonical_payload: &str) -> [u8; 32] {
    let mut hasher = Sha256::new();
    hasher.update([0x00u8]);
    hasher.update(schema_version.as_bytes());
    hasher.update(salt);
    hasher.update(canonical_payload.as_bytes());
    hasher.finalize().into()
}

/// parent = SHA256(0x01 || left || right).
pub fn hash_node(left: &[u8; 32], right: &[u8; 32]) -> [u8; 32] {
    let mut hasher = Sha256::new();
    hasher.update([0x01u8]);
    hasher.update(left);
    hasher.update(right);
    hasher.finalize().into()
}

/// Build layers; odd layers duplicate the last node.
pub fn build_layers(leaves: &[[u8; 32]]) -> Vec<Vec<[u8; 32]>> {
    assert!(!leaves.is_empty(), "cannot build a tree with no leaves");
    let mut layers: Vec<Vec<[u8; 32]>> = vec![leaves.to_vec()];
    while layers.last().expect("layer").len() > 1 {
        let previous = layers.last().expect("layer").clone();
        let mut next = Vec::with_capacity(previous.len().div_ceil(2));
        let mut index = 0;
        while index < previous.len() {
            let left = previous[index];
            let right = if index + 1 < previous.len() {
                previous[index + 1]
            } else {
                previous[index]
            };
            next.push(hash_node(&left, &right));
            index += 2;
        }
        layers.push(next);
    }
    layers
}

pub fn tree_root(layers: &[Vec<[u8; 32]>]) -> [u8; 32] {
    layers.last().expect("layer")[0]
}

pub struct ProofStep {
    pub sibling: [u8; 32],
    pub sibling_is_left: bool,
}

pub fn get_proof(layers: &[Vec<[u8; 32]>], index: usize) -> Vec<ProofStep> {
    assert!(index < layers[0].len(), "leaf index out of range");
    let mut proof = Vec::new();
    let mut current = index;
    for layer in layers.iter().take(layers.len() - 1) {
        let sibling_index = if current % 2 == 0 { current + 1 } else { current - 1 };
        let actual = if sibling_index < layer.len() { sibling_index } else { current };
        proof.push(ProofStep {
            sibling: layer[actual],
            sibling_is_left: actual < current,
        });
        current /= 2;
    }
    proof
}

pub fn verify_proof(leaf: &[u8; 32], proof: &[ProofStep], root: &[u8; 32]) -> bool {
    let mut current = *leaf;
    for step in proof {
        current = if step.sibling_is_left {
            hash_node(&step.sibling, &current)
        } else {
            hash_node(&current, &step.sibling)
        };
    }
    &current == root
}

pub fn to_hex(bytes: &[u8]) -> String {
    hex::encode(bytes)
}
