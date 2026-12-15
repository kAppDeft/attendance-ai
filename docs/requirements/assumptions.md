# Assumptions

The brief does not answer these. Each is our choice until someone corrects it.

1. One school. Admins see every class; a teacher sees only classes assigned to them; a class has one teacher.
2. Attendance is once per student per day, not per lesson.
3. Statuses are present, absent, late and excused.
4. Percentage = (present + late) ÷ (present + late + absent). Excused and unmarked days are left out. No marked days shows "no data", not 0%.
5. Not marked is never reported as absent.
6. Any past date can be corrected. Future dates are refused. There is no holiday calendar.
7. "Today" follows the school's timezone, set to Asia/Kolkata by default.
8. Login accounts come from sample data. There is no screen for creating teacher accounts.
9. All sample students are invented. Parent emails use `example.com`, which cannot receive mail, unless `SAMPLE_PARENT_EMAIL` is set to an inbox the team controls; then every sample parent uses a variation of that address.
10. A student who changes class belongs to the new class from the move date. If already marked that day, they count in the old class until the next day.
