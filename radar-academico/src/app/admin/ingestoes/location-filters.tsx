"use client";

import { useState } from "react";
import { usePathname, useRouter, useSearchParams } from "next/navigation";
import type { BrazilianStateCode } from "@/lib/location";

type LocationFiltersProps = {
  states: BrazilianStateCode[];
  cities: string[];
  stateCode: BrazilianStateCode | null;
  cityName: string | null;
};

// The list belongs to the applied UF until the next navigation completes.
export function cityFilter(stateCode: BrazilianStateCode | null, state: string, cities: string[], city: string) {
  const options = stateCode && state === stateCode ? cities : [];
  return { options, value: options.includes(city) ? city : "" };
}

export function LocationFilters({ states, cities, stateCode, cityName }: LocationFiltersProps) {
  const router = useRouter();
  const pathname = usePathname();
  const searchParams = useSearchParams();
  const [state, setState] = useState<string>(stateCode ?? "");
  const [city, setCity] = useState(cityName ?? "");
  const cityField = cityFilter(stateCode, state, cities, city);

  const replace = (nextState: string | null, nextCity: string | null) => {
    const params = new URLSearchParams(searchParams.toString());
    if (nextState) params.set("uf", nextState);
    else params.delete("uf");
    if (nextState && nextCity) params.set("cidade", nextCity);
    else params.delete("cidade");
    const query = params.toString();
    router.replace(query ? `${pathname}?${query}` : pathname, { scroll: false });
  };

  return (
    <form onSubmit={event => {
      event.preventDefault();
      replace(state || null, cityField.value || null);
    }} className="mt-5 grid gap-4 rounded-2xl border border-slate-200 bg-white p-4 sm:grid-cols-[minmax(0,1fr)_minmax(0,1fr)_auto] sm:items-end">
      <label className="grid gap-2 text-sm font-semibold text-slate-700" htmlFor="monitor-state">
        Estado/UF
        <select
          id="monitor-state"
          className="min-h-11 rounded-lg border border-slate-300 bg-white px-3 font-normal"
          value={state}
          aria-controls="monitor-city"
          onChange={event => { setState(event.target.value); setCity(""); }}
        >
          <option value="">Todos os estados</option>
          {states.map((state) => <option key={state} value={state}>{state}</option>)}
        </select>
      </label>
      <label className="grid gap-2 text-sm font-semibold text-slate-700" htmlFor="monitor-city">
        Cidade
        <select
          id="monitor-city"
          className="min-h-11 rounded-lg border border-slate-300 bg-white px-3 font-normal disabled:cursor-not-allowed disabled:bg-slate-100"
          value={cityField.value}
          disabled={cityField.options.length === 0}
          onChange={event => setCity(event.target.value)}
        >
          <option value="">Todas as cidades</option>
          {cityField.options.map((city) => <option key={`${stateCode}-${city}`} value={city}>{city}</option>)}
        </select>
      </label>
      <div className="flex flex-wrap gap-2">
        <button type="submit" data-ap-button="primary">Aplicar filtros</button>
        <button data-ap-button="secondary"
          type="button"
          disabled={!stateCode && !cityName && !state}
          onClick={() => { setState(""); setCity(""); replace(null, null); }}
        >
          Limpar filtros
        </button>
      </div>
      {state && state !== stateCode && <p role="status" className="sm:col-span-3">Aplique o estado para carregar as cidades.</p>}
    </form>
  );
}
