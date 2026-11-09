# Copyright (c) 2026, Shashank Dixit and contributors
# For license information, please see license.txt

from rent_management import access


def execute():
	"""Staff logins have no Desk (access.py), but on sites where syncing the DocTypes made the role
	first it came with Desk access, and so did their logins."""
	access.ensure_role()
