# The bundled hearing test had no reader, and every check was green (Dec 31, ADR 0131)

The page makes the address of its reader itself. The bundler can't follow that, said so in a warning, and put "Cannot find module" in its place. We read its errors only. The release check walked the source files, the unit tests read the bundle's text, and the walk from version to version opens two pages of ten. It stood there for a day, next in line to go live. Now the check walks the bundle.

Rule: what goes out is walked as it goes out, every page of it, before the first release made in a new way; and a build tool's warning stops the build like an error.
