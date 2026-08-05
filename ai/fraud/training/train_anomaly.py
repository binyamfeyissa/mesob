"""Train Isolation Forest anomaly detector for Mesob Fraud / AML."""
import argparse
import json
import os
import pickle

import numpy as np


def load_data(data_path: str) -> np.ndarray:
    """Load transaction features from JSONL. Returns numpy array."""
    FEATURE_KEYS = [
        "amount_minor",
        "count_1h",
        "count_24h",
        "unique_counterparties_1h",
        "volume_1h_minor"
    ]
    # We sort keys to match what `anomaly.py` does during inference
    sorted_keys = sorted(FEATURE_KEYS)
    
    rows = []
    with open(data_path) as f:
        for line in f:
            if not line.strip():
                continue
            record = json.loads(line)
            row = [record.get(k, 0.0) for k in sorted_keys]
            rows.append(row)
            
    return np.array(rows)


def train(X: np.ndarray, contamination: float = 0.01):
    """Train Isolation Forest."""
    try:
        from sklearn.ensemble import IsolationForest
    except ImportError:
        raise RuntimeError("scikit-learn not installed - run pip install scikit-learn")

    print(f"Training on {len(X)} samples with contamination {contamination}...")
    model = IsolationForest(
        n_estimators=100,
        contamination=contamination,
        random_state=42,
        n_jobs=-1
    )
    model.fit(X)
    return model


def main():
    parser = argparse.ArgumentParser(description="Train Mesob Fraud Anomaly Detector")
    parser.add_argument("--data-path", required=True, help="Path to training data (JSONL)")
    parser.add_argument("--output-path", required=True, help="Path to save model pickle")
    parser.add_argument("--contamination", type=float, default=0.01, help="Expected anomaly fraction")
    args = parser.parse_args()

    if not os.path.exists(args.data_path):
        print(f"Error: Data file {args.data_path} not found.")
        return

    X = load_data(args.data_path)
    if len(X) < 10:
        print(f"Error: Too little data ({len(X)} rows). Minimum 10 rows required.")
        return
        
    model = train(X, args.contamination)

    os.makedirs(os.path.dirname(os.path.abspath(args.output_path)), exist_ok=True)
    with open(args.output_path, "wb") as f:
        pickle.dump(model, f)

    print(f"Model saved to {args.output_path}")

if __name__ == "__main__":
    main()
