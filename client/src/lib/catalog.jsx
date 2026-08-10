import { createContext, useContext, useEffect, useState, useMemo } from 'react';
import { api } from './api.js';

const CatalogContext = createContext({ skills: [], categories: [], roles: [], platforms: [], availability: [] });

/**
 * The skill taxonomy is server-owned. Loading it once here keeps every picker,
 * filter and label in the app in step with the scoring engine.
 */
export function CatalogProvider({ children }) {
  const [catalog, setCatalog] = useState({ skills: [], categories: [], roles: [], platforms: [], availability: [] });

  useEffect(() => {
    let active = true;
    api.get('/catalog')
      .then((data) => active && setCatalog(data))
      .catch(() => { /* the UI degrades to empty pickers rather than crashing */ });
    return () => { active = false; };
  }, []);

  const value = useMemo(() => ({
    ...catalog,
    skillBySlug: new Map(catalog.skills.map((skill) => [skill.slug, skill])),
    byCategory: catalog.categories.map((category) => ({
      ...category,
      skills: catalog.skills.filter((skill) => skill.category === category.key)
    }))
  }), [catalog]);

  return <CatalogContext.Provider value={value}>{children}</CatalogContext.Provider>;
}

export const useCatalog = () => useContext(CatalogContext);
