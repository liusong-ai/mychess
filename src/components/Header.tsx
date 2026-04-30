import React, { useState } from "react";
import ModelSelect from "./ModelSelect";

export default function Header({ onModelChange }: { onModelChange: (modelId: string) => void }) {
  const [selected, setSelected] = useState<string | null>(null);

  const handleChange = (modelId: string) => {
    setSelected(modelId);
    onModelChange(modelId);
  };

  return (
    <header className="w-full bg-gray-800 text-white p-4 flex items-center justify-between">
      <h1 className="text-xl font-bold">My Chess</h1>
      <ModelSelect selected={selected} onChange={handleChange} />
    </header>
  );
}
