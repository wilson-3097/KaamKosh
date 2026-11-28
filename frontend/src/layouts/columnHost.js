// One context carries the overlay host element (the phone column, or the web root). The kit owns it
// (components/ts/m/MSheet.jsx); this file only re-exports it for the shells and the screens.
export { ColumnHostContext, useColumnHost } from "@/components/ts/m/MSheet.jsx";
