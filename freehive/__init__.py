"""FreeHive: aggregate free-tier LLM APIs and use them as subagents.

The package has two entry points:

* ``fh``  - the command-line client (``freehive.cli``)
* ``fhd`` - the per-user background service (``freehive.service``)
"""

from .common import VERSION as __version__

__all__ = ["__version__"]
