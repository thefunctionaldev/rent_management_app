# Copyright (c) 2026, Shashank Dixit and Contributors
# See license.txt

import frappe
from frappe.tests import IntegrationTestCase
from frappe.utils import add_days, nowdate

from rent_management import access, api, register, salaries
from rent_management.rent_management_system.doctype.tenant_space_allotment.test_tenant_space_allotment import (
	make_allotment,
	make_property,
	make_room,
	make_tenant,
)


class TestStaffAccess(IntegrationTestCase):
	def setUp(self):
		frappe.set_user("Administrator")
		self.a, self.b = make_property(), make_property()
		self.stay_a = make_allotment(
			room=make_room(rent=6000, property=self.a), allotment_date=add_days(nowdate(), -10)
		)
		self.stay_b = make_allotment(
			room=make_room(rent=6000, property=self.b), allotment_date=add_days(nowdate(), -10)
		)
		self.warden = self.staff_login("Manjunath", self.a, ["register", "payments"])

	def tearDown(self):
		frappe.set_user("Administrator")
		frappe.local.rent_staff_access = {}

	def staff_login(self, name, building, areas, all_buildings=0):
		staff = api.save_staff(
			{"staff_name": name, "role": "Warden", "property": building, "monthly_salary": 12000}
		)
		email = f"{name.lower()}.{frappe.generate_hash(length=5)}@staff.example"
		result = api.give_staff_login(staff, email, areas, all_buildings)
		self.assertIn("/update-password?key=", result["link"])
		return frappe._dict(staff=staff, user=email)

	def as_user(self, user):
		frappe.set_user(user)
		frappe.local.rent_staff_access = {}

	def test_the_login(self):
		user = frappe.get_doc("User", self.warden.user)
		self.assertEqual(user.user_type, "Website User")  # no Desk
		self.assertIn(access.STAFF_ROLE, frappe.get_roles(user.name))
		self.as_user(self.warden.user)
		boot = api.get_boot()
		self.assertEqual(
			boot["access"], {"areas": ["payments", "register"], "building": self.a, "staff_name": "Manjunath"}
		)
		self.assertEqual([p.name for p in boot["properties"]], [self.a])

		frappe.set_user("Administrator")
		api.remove_staff_login(self.warden.staff)
		self.assertEqual(frappe.db.get_value("User", self.warden.user, "enabled"), 0)
		self.assertNotIn(access.STAFF_ROLE, frappe.get_roles(self.warden.user))

	def test_only_their_areas(self):
		self.as_user(self.warden.user)
		self.assertTrue(api.get_register(self.a)["buildings"])
		for denied in (
			lambda: api.get_profit_and_loss(),
			lambda: api.get_salaries(),
			lambda: api.get_settings(),
			lambda: api.get_food(property=self.a),  # not one of their areas
			lambda: api.reveal_aadhaar(self.stay_a.tenant),
			lambda: api.get_dashboard(self.a),
			lambda: api.give_staff_login(self.warden.staff, self.warden.user, ["food"]),
		):
			self.assertRaises(frappe.PermissionError, denied)

	def test_only_their_building(self):
		self.as_user(self.warden.user)
		self.assertRaises(frappe.PermissionError, api.get_register, self.b)
		self.assertRaises(frappe.PermissionError, api.get_register)  # all buildings
		api.save_attendance(self.a, nowdate(), [{"allotment": self.stay_a.name, "status": "Present"}])

		# Frappe's own record APIs: their areas and building only
		self.assertEqual(
			{r.property for r in frappe.get_list(register.ATTENDANCE, fields=["property"])}, {self.a}
		)
		self.assertEqual(frappe.get_list("Property Expense"), [])  # not an area of theirs
		frappe.set_user("Administrator")
		night_b = register.save_attendance(
			self.b, nowdate(), [{"allotment": self.stay_b.name, "status": "Present"}]
		)
		self.as_user(self.warden.user)
		self.assertFalse(frappe.has_permission(register.ATTENDANCE, "read", doc=night_b))
		self.assertFalse(frappe.has_permission(salaries.SLIP, "read"))

	def test_warden_unpaid_list_and_cash(self):
		from frappe.utils import get_first_day

		from rent_management.rent_management_system.doctype.tenant_rent_invoice.test_tenant_rent_invoice import (
			make_invoice,
		)

		day = get_first_day(nowdate())
		months = ("January", "February", "March", "April", "May", "June", "July", "August", "September",
			"October", "November", "December")  # fmt: skip
		bill_a = make_invoice(self.stay_a, billing_month=months[day.month - 1], billing_year=day.year,
			posting_date=str(day), submit=True)  # fmt: skip
		make_invoice(self.stay_b, billing_month=months[day.month - 1], billing_year=day.year,
			posting_date=str(day), submit=True)  # fmt: skip

		self.as_user(self.warden.user)
		unpaid = api.get_staff_home(self.a)["unpaid"]
		self.assertEqual([r["invoice"] for r in unpaid["rows"]], [bill_a.name])  # their building only
		self.assertEqual(unpaid["rows"][0]["bill_outstanding"], bill_a.outstanding_amount)

		# "Collected cash": in their cash book
		name = api.record_payment(bill_a.name, bill_a.outstanding_amount, "Cash", nowdate())
		self.assertEqual(frappe.db.get_value("Rent Payment", name, "collected_by"), self.warden.user)
		self.assertEqual(api.get_staff_home(self.a)["unpaid"]["rows"], [])

	def test_staff_are_notified_for_their_building(self):
		register.request_leave(self.stay_a.name, nowdate(), add_days(nowdate(), 2))
		self.assertTrue(
			frappe.db.exists(
				"Notification Log", {"for_user": self.warden.user, "link": "/rent/register?tab=leave"}
			)
		)
		frappe.db.delete("Notification Log", {"for_user": self.warden.user})
		register.request_leave(self.stay_b.name, nowdate(), add_days(nowdate(), 2))
		self.assertFalse(frappe.db.exists("Notification Log", {"for_user": self.warden.user}))

	def test_all_buildings_login(self):
		cook = self.staff_login("Lakshmamma", self.a, ["food"], all_buildings=1)
		self.as_user(cook.user)
		self.assertIsNone(api.get_boot()["access"]["building"])
		api.get_food()  # every building
		self.assertIn("food", api.get_staff_home(self.a))
		self.assertRaises(frappe.PermissionError, api.get_register, self.a)

	def test_tenants_of_their_building_only(self):
		warden = self.staff_login("Rekha", self.a, ["rooms", "payments"])
		ours, theirs, no_room = self.stay_a.tenant, self.stay_b.tenant, make_tenant().name
		self.as_user(warden.user)

		listed = {str(name) for name in frappe.get_list("Tenant", pluck="name", limit_page_length=0)}
		self.assertLessEqual({str(ours), str(no_room)}, listed)
		self.assertNotIn(str(theirs), listed)
		self.assertTrue(frappe.has_permission("Tenant", "read", doc=frappe.get_doc("Tenant", ours)))
		for ptype in ("read", "write", "delete"):
			self.assertFalse(frappe.has_permission("Tenant", ptype, doc=frappe.get_doc("Tenant", theirs)))
		self.assertTrue(api.get_tenant(ours))
		self.assertRaises(frappe.PermissionError, api.get_tenant, theirs)
		self.assertRaises(frappe.PermissionError, api.save_tenant, {"name": theirs, "guardian_name": "No"})

		# gone from their building, the record stays with it; moved in elsewhere, it follows them
		frappe.set_user("Administrator")
		self.stay_a.reload()
		self.stay_a.vacate(nowdate())
		self.as_user(warden.user)
		self.assertTrue(frappe.has_permission("Tenant", "read", doc=frappe.get_doc("Tenant", ours)))
		frappe.set_user("Administrator")
		make_allotment(
			room=make_room(rent=6000, property=self.b),
			tenant=frappe.get_doc("Tenant", ours),
			allotment_date=nowdate(),
		)
		self.as_user(warden.user)
		self.assertFalse(frappe.has_permission("Tenant", "read", doc=frappe.get_doc("Tenant", ours)))

	def test_endpoints_refuse_records_of_other_buildings(self):
		warden = self.staff_login("Suresh", self.a, ["rooms", "payments", "register"])
		theirs = self.stay_b.tenant
		frappe.set_user("Administrator")
		bill = api.create_invoice(self.stay_b.name, "January", 2031, submit=1)
		self.as_user(warden.user)
		for endpoint, args in (
			(api.mark_invoices_paid, ([bill],)),
			(api.mark_invoices_paid, (frappe.as_json([bill]),)),
			(api.send_checkin, (self.stay_b.name,)),
			(api.give_notice, (self.stay_b.name,)),
			(api.get_renewal, (self.stay_b.name,)),
			(api.get_transfer_options, (self.stay_b.name,)),
			(api.transfer_stay, (self.stay_a.name, self.stay_b.room)),
			(api.add_leave, (self.stay_b.name, nowdate(), nowdate())),
			(api.invite_tenant, (theirs,)),
			(api.download_no_dues, (theirs,)),
			(api.get_rent_receipts, (theirs,)),
			(api.get_tenant_documents, (theirs,)),
			(api.save_tenant_document, (theirs, {"document_type": "Other"})),
		):
			self.assertRaises(frappe.PermissionError, endpoint, *args)
		self.assertIn("rooms", api.get_transfer_options(self.stay_a.name))
		self.assertIn("documents", api.get_tenant_documents(self.stay_a.tenant))

	def test_their_role_has_no_desk(self):
		frappe.set_user("Administrator")
		frappe.db.set_value("Role", access.STAFF_ROLE, "desk_access", 1)
		access.ensure_role()
		self.assertEqual(frappe.db.get_value("Role", access.STAFF_ROLE, "desk_access"), 0)
