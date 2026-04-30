import React, { useEffect, useState } from "react";
import { fetchModels, ModelInfo } from "../api/lsStudio";

type Props = {
  selected: string | null;
  onChange: (modelId: string) => void;
};

export default function ModelSelect({ selected, onChange }: Props) {
  const [models, setModels] = useState<ModelInfo[]>([]);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    fetchModels()
      .then(setModels)
      .catch((e) => setError(e.message));
  }, []);

  if (error) {
    return <div className="text-red-600">Failed to load models</div>;
  }

  return (
    <select
      value={selected ?? ""}
      onChange={(e) => onChange(e.target.value)}
      className="border rounded p-1"
    >
      <option value="" disabled>
        Select AI model
      </option>
      {models.map((m) => (
        <option key={m.id} value={m.id}>
          {m.name}
        </option>
      ))}
    </select>
  );
}
