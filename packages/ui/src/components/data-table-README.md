# Data Table Components

A comprehensive set of TanStack Table components with shadcn/ui styling for building data tables with search, filtering, sorting, and pagination.

## Components

### DataTable
Main table component with built-in features:
- Search functionality
- Column visibility toggle
- Sorting
- Pagination
- Row selection
- Loading states with skeleton
- Row click handlers

### DataTableColumnHeader
Sortable column header with dropdown menu for sorting and hiding columns.

### DataTableRowActions
Dropdown menu for row-specific actions.

### DataTableToolbar
Customizable toolbar with search and filter reset functionality.

### DataTablePagination
Advanced pagination controls with numbered page buttons, first/last navigation, and page size selection.

## Basic Usage

```tsx
import { DataTable, DataTableColumnHeader } from "@workspace/ui"
import { ColumnDef } from "@tanstack/react-table"

type User = {
  id: string
  name: string
  email: string
  status: "active" | "inactive"
}

const columns: ColumnDef<User>[] = [
  {
    accessorKey: "name",
    header: ({ column }) => (
      <DataTableColumnHeader column={column} title="Name" />
    ),
  },
  {
    accessorKey: "email",
    header: ({ column }) => (
      <DataTableColumnHeader column={column} title="Email" />
    ),
  },
  {
    accessorKey: "status",
    header: "Status",
  },
]

function UsersPage() {
  const [users, setUsers] = useState<User[]>([])
  const [loading, setLoading] = useState(true)

  return (
    <DataTable
      columns={columns}
      data={users}
      loading={loading}
      searchKey="name"
      searchPlaceholder="Search users..."
      onRowClick={(user) => {
        // Handle row click
        console.log("Selected user:", user)
      }}
    />
  )
}
```

## Advanced Usage with Custom Toolbar

```tsx
import {
  DataTable,
  DataTableColumnHeader,
  DataTableToolbar,
  DataTablePagination,
} from "@workspace/ui"

function AdvancedTable() {
  return (
    <div className="space-y-4">
      <DataTableToolbar
        table={table}
        searchKey="name"
        searchPlaceholder="Search users..."
      >
        <Button>Add User</Button>
      </DataTableToolbar>
      
      <DataTable
        columns={columns}
        data={data}
        loading={loading}
      />
      
      <DataTablePagination table={table} />
    </div>
  )
}
```

## Props

### DataTable Props
- `columns`: ColumnDef[] - Table column definitions
- `data`: TData[] - Table data
- `loading?`: boolean - Show skeleton loading state
- `searchKey?`: string - Column key for search functionality
- `searchPlaceholder?`: string - Search input placeholder
- `onRowClick?`: (row: TData) => void - Row click handler

### DataTableColumnHeader Props
- `column`: Column - TanStack table column
- `title`: string - Column header title

### DataTableRowActions Props
- `row`: TData - Row data
- `actions?`: Array of action objects with label, onClick, and optional variant

## Features

- ✅ Sorting (ascending/descending)
- ✅ Search/filtering
- ✅ Column visibility toggle
- ✅ Row selection (single/multiple)
- ✅ Pagination with page numbers and page size control
- ✅ Loading states with skeleton
- ✅ Row click handlers
- ✅ Responsive design
- ✅ Accessible (ARIA labels, keyboard navigation)
- ✅ shadcn/ui theming