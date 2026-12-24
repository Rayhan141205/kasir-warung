import React from 'react'
export const useSearch = <T>(items: T[], searchTerm: string, searchFields: (keyof T)[]) => {
  const [filteredItems, setFilteredItems] = React.useState<T[]>(items)

  React.useEffect(() => {
    if (!searchTerm.trim()) {
      setFilteredItems(items)
      return
    }

    const term = searchTerm.toLowerCase()
    const results = items.filter((item) =>
      searchFields.some((field) =>
        String(item[field]).toLowerCase().includes(term)
      )
    )
    setFilteredItems(results)
  }, [searchTerm, items])

  return filteredItems
}