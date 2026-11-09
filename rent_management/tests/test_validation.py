# Copyright (c) 2026, Shashank Dixit and Contributors
# See license.txt

import frappe
from frappe.tests import IntegrationTestCase
from frappe.utils import nowdate

from rent_management import api, validation
from rent_management.rent_management_system.doctype.tenant_space_allotment.test_tenant_space_allotment import (
	make_allotment,
	make_property,
	make_room,
)


class TestValidation(IntegrationTestCase):
	def test_numbers_that_cannot_be_stored(self):
		for bad in ("nan", "inf", "-inf"):
			self.assertRaises(
				frappe.ValidationError,
				api.save_expense,
				{
					"property": make_property(),
					"amount": bad,
					"category": "Other",
					"expense_date": nowdate(),
					"mode_of_payment": "Cash",
				},
			)
			self.assertRaises(
				frappe.ValidationError,
				validation.check_finite,
				frappe.get_doc({"doctype": "Property Expense", "amount": float(bad)}),
			)
			stay = make_allotment(room=make_room(rent=6000), allotment_date=nowdate())
			self.assertRaises(frappe.ValidationError, api.revise_rent, stay.name, bad)
			self.assertRaises(
				frappe.ValidationError, api.create_invoice, stay.name, "January", 2031, discount_amount=bad
			)
		self.assertIsNone(
			validation.check_finite(frappe.get_doc({"doctype": "Property Expense", "amount": 10}))
		)
