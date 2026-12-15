### Changed

- **Breaking: `@dialecte/core` is now a peer dependency** (`^0.23.0`; it was a dependency pinned to 0.21.1). An app installs `@dialecte/core` itself, at that range, next to `@dialecte/plc`, so one copy of core serves the whole app and the types of its documents and projects match. Install both: `npm i @dialecte/plc @dialecte/core`. An app moves its other dialecte packages to core 0.23.0 with this one, keeping one `@dialecte/core` in its lockfile.

### Added

- `Plc.ExtendedQuery<Custom>` and `Plc.ExtendedTransaction<Custom>` types, next to `Plc.ExtendedDocument<Custom>`, for a local extension verb that calls the verbs of other modules.

### Fixed

- `Plc.Project<Custom>` accepts an extension module added to the package's own modules.
