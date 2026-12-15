### Changed

- **Breaking: `@dialecte/core` is now a peer dependency** (`^0.23.0`; it was a dependency pinned to 0.21.1). An app installs `@dialecte/core` itself, at that range, next to `@dialecte/plc`, so one copy of core serves the whole app and the types of its documents and projects match. Install both: `npm i @dialecte/plc @dialecte/core`. An app moves its other dialecte packages to core 0.23.0 with this one, keeping one `@dialecte/core` in its lockfile.
- **Breaking, from core 0.22 and 0.23** (what an app meets on the way): an extension module key that names a member of a query or of a transaction (`store`, `kind`, `getRecord`, `validate` and the like) is refused, as a type error and at run time (`EXTENSION_NAME_RESERVED`); register the module under another key. `bindExtensions` is removed: add modules to a document you were handed with `doc.extend(modules)`. A copy of core at another version finds no storage kind registered by this one (`PROJECT_STORAGE_NOT_REGISTERED`); load one version of core per page. Stored data is not affected.
- Type cost: the type bench's whole program for plc goes from 34,846 to 38,203 instantiations (+9.6%) and its import scenario from 18,582 to 18,861 (+1.5%). Almost all of it comes from core's own types between 0.21.1 and 0.23.0 (3,452 added instantiations in a measure of the package's build); the two new aliases add 25, and the corrected `Plc.Project` adds none.

### Added

- `Plc.ExtendedQuery<Custom>` and `Plc.ExtendedTransaction<Custom>` types, next to `Plc.ExtendedDocument<Custom>`, for a local extension verb that calls the verbs of other modules.
