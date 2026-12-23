//! PDF helpers compiled to WebAssembly. Page paint is assembled in
//! TypeScript; this crate supplies Standard-security padding and RC4
//! for password tests and production encryption.

use md5::{Digest, Md5};
use wasm_bindgen::prelude::*;

const PAD: [u8; 32] = [
    0x28, 0xbf, 0x4e, 0x5e, 0x4e, 0x75, 0x8a, 0x41, 0x64, 0x00, 0x4e, 0x56, 0xff,
    0xfa, 0x01, 0x08, 0x2e, 0x2e, 0x00, 0xb6, 0xd0, 0x68, 0x3e, 0x80, 0x2f, 0x0c,
    0xa9, 0xfe, 0x64, 0x53, 0x69, 0x7a,
];

fn pad_password(password: &[u8]) -> [u8; 32] {
    let mut out = [0u8; 32];
    let n = password.len().min(32);
    out[..n].copy_from_slice(&password[..n]);
    if n < 32 {
        out[n..].copy_from_slice(&PAD[..32 - n]);
    }
    out
}

fn rc4(key: &[u8], data: &[u8]) -> Vec<u8> {
    let mut s: Vec<u8> = (0..=255).collect();
    let mut j = 0u8;
    for i in 0..256 {
        j = j.wrapping_add(s[i]).wrapping_add(key[i % key.len()]);
        s.swap(i, j as usize);
    }
    let mut i = 0u8;
    j = 0;
    data
        .iter()
        .map(|b| {
            i = i.wrapping_add(1);
            j = j.wrapping_add(s[i as usize]);
            s.swap(i as usize, j as usize);
            b ^ s[s[i as usize].wrapping_add(s[j as usize]) as usize]
        })
        .collect()
}

/// PDF password pad (ISO 32000).
#[wasm_bindgen(js_name = padPassword)]
pub fn pad_password_js(password: &[u8]) -> Vec<u8> {
    pad_password(password).to_vec()
}

/// RC4 used by PDF Standard security revisions 2–3.
#[wasm_bindgen]
pub fn rc4_crypt(key: &[u8], data: &[u8]) -> Vec<u8> {
    rc4(key, data)
}

/// MD5 digest for the Standard security handler.
#[wasm_bindgen]
pub fn md5_digest(data: &[u8]) -> Vec<u8> {
    Md5::digest(data).to_vec()
}
