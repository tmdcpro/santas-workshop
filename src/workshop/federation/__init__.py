"""Stage-1 Federation: Ed25519-signed hash-chained Merkle JSONL ledger and multi-node rollup."""

from .merkle_ledger import (
    FederatedEvent,
    FederatedMerkleLog,
    FederationAggregator,
    NodeIdentity,
    VerificationReport,
    generate_node_identity,
    load_or_create_identity,
    verify_chain_events,
    verify_chain_file,
)

__all__ = [
    "FederatedEvent",
    "FederatedMerkleLog",
    "FederationAggregator",
    "NodeIdentity",
    "VerificationReport",
    "generate_node_identity",
    "load_or_create_identity",
    "verify_chain_events",
    "verify_chain_file",
]
