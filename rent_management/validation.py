# Copyright (c) 2026, Shashank Dixit and contributors
# For license information, please see license.txt

"""Numbers that can't be stored: a clear refusal, rather than a server error."""

import math

import frappe
from frappe import _
from frappe.utils import flt

NUMBER_FIELDS = ("Currency", "Float", "Percent")


def check_finite(doc, method=None):
	"""flt("nan") and flt("inf") are numbers to Python, but can't be stored or added up."""
	for row in [doc, *doc.get_all_children()]:
		for df in row.meta.fields:
			if df.fieldtype in NUMBER_FIELDS and not math.isfinite(flt(row.get(df.fieldname))):
				frappe.throw(_("Enter a valid number for {0}.").format(_(df.label)))
