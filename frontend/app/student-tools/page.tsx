import {meta} from "@/lib/site"
import {students} from "@/lib/student/catalog"
import {Hub} from "@/components/student/Hub"
import {Links,Crumbs,Collection} from "@/components/Public"
import {Offline} from "@/components/student/Offline"
export const metadata=meta("/student-tools","Student Tools for Online Forms","Prepare photos, signatures, scanned certificates and PDFs on your device. Check each limit and download individual files or a ZIP.")
export default function Page(){return <div className="st st-stack"><Crumbs name="Student Tools" path="/student-tools"/><Collection title="Student Tools" path="/student-tools" items={students}/><Hub/><Offline/><h2>More image tools</h2><Links list={students.slice(9)}/><p>KB and MB measure storage. Pixels measure width and height. <a href="/guides/kb-vs-mb-vs-pixels">See examples</a> or <a href="/guides">browse all guides</a>.</p><p>Independent tools. Check the latest official notice for your cycle. Passing these checks does not guarantee acceptance.</p></div>}