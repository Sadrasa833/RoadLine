"""Seed editable demonstration content for local development.

All operational details, fleet records, coverage, and testimonials created here
are clearly marked as sample content. Replace them before a production launch.
"""
from datetime import date

from django.conf import settings
from django.core.management.base import BaseCommand, CommandError
from django.db import transaction

from apps.content.models import CompanySettings, Faq, Testimonial, WebsitePage
from apps.drivers.models import Driver
from apps.fleet.models import Vehicle, VehicleCategory
from apps.locations.models import ServiceArea
from apps.services.models import Service

SERVICES = [
    {
        "slug": "light-duty-towing",
        "title": "Light-Duty Towing",
        "category": Service.Category.TOWING,
        "summary": "Safe, damage-conscious towing for cars, SUVs, crossovers, and light trucks.",
        "hero_image_url": "/images/service-light-duty.jpg",
        "icon": "car-front",
        "featured": True,
        "sort_order": 10,
        "description": """A breakdown or collision is stressful enough. Our light-duty towing service is built around a careful, coordinated response that protects your vehicle and gets you moving again.

We start by clarifying the vehicle, its condition, and the pickup environment. A wheel-lift or flatbed solution is then matched to the vehicle and the route, with securement checked before the truck leaves the scene.

From downtown curb lanes to underground garages and tight residential streets, the plan is based on what is actually possible at the location. If access is restricted, dispatch will discuss options before a truck is committed.

Every request is reviewed by a person. Submitting the form does not lock in a price or guarantee immediate dispatch - it gives our team the details needed to respond accurately.""",
        "benefits": [
            "Flatbed and wheel-lift options matched to the vehicle",
            "Careful loading with soft straps and protected contact points",
            "City, highway, and residential pickup coordination",
            "Clear communication from receipt through delivery",
        ],
        "process_steps": [
            {"title": "Tell us what happened", "description": "Share the vehicle, condition, pickup location, and destination."},
            {"title": "Dispatch reviews the details", "description": "We check access, equipment, and timing before confirming the job."},
            {"title": "Secure loading", "description": "The operator loads and secures the vehicle using equipment suited to the condition."},
            {"title": "Delivery and confirmation", "description": "You receive an update when the vehicle is delivered to the agreed destination."},
        ],
        "related": ["flatbed-towing", "roadside-assistance", "accident-recovery"],
    },
    {
        "slug": "medium-duty-towing",
        "title": "Medium-Duty Towing",
        "category": Service.Category.TOWING,
        "summary": "Towing and transport for cube vans, box trucks, step vans, and commercial fleets.",
        "hero_image_url": "/images/service-medium-duty.jpg",
        "icon": "truck",
        "featured": True,
        "sort_order": 20,
        "description": """Medium-duty vehicles keep businesses running, and an unexpected breakdown can affect more than one delivery. We coordinate commercial towing with an emphasis on safety, clear timing, and practical recovery planning.

Requests are reviewed for vehicle weight, height, wheelbase, loading conditions, and pickup access. That review determines whether a medium-duty wrecker, flatbed, or another transport solution is the right fit.

For fleet managers, we capture unit and contact details so dispatch can communicate with the right person. Cargo, refrigeration, and specialized equipment requirements should be noted in the request so they are part of the plan.

Availability and pricing are confirmed after review. The online request is an intake step, not an automatically accepted job.""",
        "benefits": [
            "Commercial vehicle intake with unit and contact details",
            "Height, weight, and access reviewed before dispatch",
            "Coordination with fleet managers and site contacts",
            "Documentation for internal fleet records",
        ],
        "process_steps": [
            {"title": "Submit vehicle and site details", "description": "Include unit type, dimensions if known, cargo notes, and site contact."},
            {"title": "Equipment review", "description": "Dispatch matches the requested job to a suitable truck and operator."},
            {"title": "Coordinated recovery", "description": "The site contact is briefed and the vehicle is loaded under a clear plan."},
            {"title": "Delivery update", "description": "Delivery is confirmed to the destination or service facility."},
        ],
        "related": ["heavy-duty-towing", "flatbed-towing", "equipment-transportation"],
    },
    {
        "slug": "heavy-duty-towing",
        "title": "Heavy-Duty Towing",
        "category": Service.Category.TOWING,
        "summary": "Recovery planning and heavy towing support for tractors, trailers, buses, and commercial vehicles.",
        "hero_image_url": "/images/service-heavy-duty.jpg",
        "icon": "truck",
        "featured": True,
        "sort_order": 30,
        "description": """Heavy vehicles require more than a larger truck. They require an honest assessment of load, terrain, traffic exposure, and the safest way to bring the situation under control.

Our heavy-duty intake captures the information dispatch needs: vehicle configuration, estimated weight, cargo, location, and whether the unit can roll. When conditions warrant it, the response is planned around a heavy wrecker, rotator, or specialized recovery support.

We do not publish automatic heavy-towing rates or promise equipment before those details are reviewed. For highway incidents, site-safety information and direction from authorities take priority.

A dispatcher will discuss the proposed plan and confirm commercial terms before work begins.""",
        "benefits": [
            "Structured heavy recovery intake and risk review",
            "Equipment planning around load, access, and conditions",
            "Clear coordination with drivers, owners, and site contacts",
            "No automatic promises before a job is assessed",
        ],
        "process_steps": [
            {"title": "Provide the configuration", "description": "Tell us the unit type, estimated weight, cargo, and whether it can roll."},
            {"title": "Scene and safety review", "description": "Dispatch reviews location, traffic exposure, and access constraints."},
            {"title": "Recovery plan confirmed", "description": "Suitable equipment and a safe approach are confirmed with the customer."},
            {"title": "Recovery and documentation", "description": "Work is completed and recorded, with next-step communication."},
        ],
        "related": ["accident-recovery", "vehicle-recovery", "container-transportation"],
    },
    {
        "slug": "roadside-assistance",
        "title": "Roadside Assistance",
        "category": Service.Category.ROADSIDE,
        "summary": "Practical help for flat tires, dead batteries, lockouts, and unexpected roadside problems.",
        "hero_image_url": "/images/service-roadside.jpg",
        "icon": "wrench",
        "featured": True,
        "sort_order": 40,
        "description": """Sometimes the right answer is a quick roadside fix, not a tow. Our roadside assistance intake is designed to identify what can be handled safely at the vehicle's location and what requires transport.

Common requests include tire changes, battery boosts, lockout assistance, and fuel delivery where available. The response depends on equipment, location safety, weather, and the specific vehicle.

If a roadside fix is not safe or practical, dispatch can discuss a towing option instead. That recommendation is based on the vehicle condition and the environment, not on a one-size-fits-all script.

We ask for an accurate location and vehicle description so the response starts with the right tools and expectations.""",
        "benefits": [
            "Phone-based triage before equipment is dispatched",
            "Roadside options followed by towing if needed",
            "Clear location and safety questions",
            "No unnecessary upsell when a safe fix is possible",
        ],
        "process_steps": [
            {"title": "Describe the issue", "description": "Tell us what is happening, where you are, and what the vehicle is doing."},
            {"title": "Safety check", "description": "Dispatch helps identify immediate safety concerns and the best response."},
            {"title": "Roadside service", "description": "The operator attempts the safe, practical fix with the available equipment."},
            {"title": "Alternative plan", "description": "If a fix is not possible, a tow or recovery option is discussed."},
        ],
        "related": ["light-duty-towing", "flatbed-towing", "vehicle-recovery"],
    },
    {
        "slug": "accident-recovery",
        "title": "Accident Recovery",
        "category": Service.Category.RECOVERY,
        "summary": "Careful vehicle recovery after a collision, with scene safety and clear communication.",
        "hero_image_url": "/images/service-accident.jpg",
        "icon": "triangle-alert",
        "featured": False,
        "sort_order": 50,
        "description": """After a collision, the recovery plan has to account for safety, damage, debris, traffic, and direction from the authorities on scene. Our accident recovery process starts with those constraints.

We ask for the vehicle location, damage observations, whether fluids are leaking, and whether the scene has been released for recovery. If emergency services are active, their instructions take priority.

The vehicle may need a flatbed, wheel-lift, or specialized recovery depending on the damage and position. Customers should not attempt to move a damaged vehicle before speaking with dispatch.

An accident recovery request is reviewed by a person. We will confirm what can be done, when, and under what commercial terms before recovery begins.""",
        "benefits": [
            "Scene-aware intake and safety questions",
            "Equipment selection based on damage and position",
            "Coordination with the customer and site contact",
            "Clear communication about what happens next",
        ],
        "process_steps": [
            {"title": "Confirm scene status", "description": "Ensure emergency services have released the scene before recovery begins."},
            {"title": "Share vehicle details", "description": "Describe damage, position, leaks, and access around the vehicle."},
            {"title": "Recovery plan", "description": "Dispatch selects a safe approach and confirms commercial terms."},
            {"title": "Transport to destination", "description": "The vehicle is moved to the agreed repair or storage destination."},
        ],
        "related": ["heavy-duty-towing", "vehicle-recovery", "flatbed-towing"],
    },
    {
        "slug": "vehicle-recovery",
        "title": "Vehicle Recovery",
        "category": Service.Category.RECOVERY,
        "summary": "Winching and recovery support for vehicles stuck in ditches, mud, snow, or difficult positions.",
        "hero_image_url": "/images/service-recovery.jpg",
        "icon": "anchor",
        "featured": False,
        "sort_order": 60,
        "description": """A vehicle that is off the road or in soft ground can quickly become more stuck when well-intentioned attempts are made without the right equipment. Recovery starts with understanding the terrain and the vehicle's position.

We ask about the ground condition, slope, nearby hazards, and how the vehicle became stuck. Photos and an accurate location help dispatch plan the approach before a truck arrives.

Recovery may involve winching, traction aids, or a combination of techniques. The safest plan might also involve moving the vehicle only to solid ground before loading it for transport.

Conditions change quickly, especially in winter. The intake process is designed to set honest expectations and avoid committing equipment before the scene is understood.""",
        "benefits": [
            "Terrain and access questions before dispatch",
            "Recovery plan based on vehicle position and safety",
            "Winching and loading options considered together",
            "No-guessing policy when the scene is unclear",
        ],
        "process_steps": [
            {"title": "Share the location", "description": "Provide an accurate location, photos if available, and the vehicle position."},
            {"title": "Conditions review", "description": "Dispatch assesses ground, slope, access, and safety concerns."},
            {"title": "Recovery execution", "description": "The operator uses an appropriate recovery approach for the scene."},
            {"title": "Safe transport", "description": "Once recovered, the vehicle can be loaded for the agreed destination."},
        ],
        "related": ["light-duty-towing", "accident-recovery", "heavy-duty-towing"],
    },
    {
        "slug": "flatbed-towing",
        "title": "Flatbed Towing",
        "category": Service.Category.TOWING,
        "summary": "Flatbed transport for low-clearance, all-wheel-drive, electric, damaged, and non-running vehicles.",
        "hero_image_url": "/images/service-flatbed.jpg",
        "icon": "truck",
        "featured": True,
        "sort_order": 70,
        "description": """Flatbed transport keeps all four wheels off the road and gives the vehicle a stable platform. It is often the right choice for low-clearance cars, all-wheel-drive systems, electric vehicles, collision damage, and vehicles that cannot roll safely.

Our request intake captures clearance, wheel condition, keys, and access details. Dispatch reviews the vehicle and destination to determine deck length and securement needs.

For longer trips, delivery expectations are discussed up front. Vehicles are secured with appropriate straps and, where needed, wheel protection to avoid unnecessary contact with sensitive components.

Flatbed availability and pricing are confirmed after review. If a flatbed is not needed, dispatch will explain the alternatives.""",
        "benefits": [
            "All-wheel transport with no wheels on the road",
            "Suitable for low-clearance and electric vehicles",
            "Options for damaged or non-running vehicles",
            "Clear deck length and securement planning",
        ],
        "process_steps": [
            {"title": "Vehicle and access details", "description": "Share clearance, condition, keys, and loading location."},
            {"title": "Deck and route review", "description": "Dispatch confirms bed length, equipment, and destination access."},
            {"title": "Careful loading", "description": "The vehicle is winched on and secured for the route."},
            {"title": "Secure delivery", "description": "The vehicle is unloaded at the destination and the job is closed out."},
        ],
        "related": ["light-duty-towing", "medium-duty-towing", "rv-transportation"],
    },
    {
        "slug": "motorcycle-transportation",
        "title": "Motorcycle Transportation",
        "category": Service.Category.TRANSPORT,
        "summary": "Secure motorcycle transport with proper chocks, soft straps, and route planning.",
        "hero_image_url": "/images/service-motorcycle.jpg",
        "icon": "bike",
        "featured": False,
        "sort_order": 80,
        "description": """Motorcycles need dedicated attention in transit. Paint, plastics, controls, and suspension can be damaged by poorly placed straps or improvised loading.

We ask for the make, model, condition, and whether the bike can be rolled. Dispatch then plans a transport setup with wheel chocks, soft tie-downs, and appropriate contact points.

For non-running bikes, loading may require extra hands or equipment. That should be noted in the request so the operator arrives prepared rather than improvising at the curb.

Motorcycle transport is booked after details are reviewed. The online request does not charge a card or confirm a price automatically.""",
        "benefits": [
            "Soft tie-downs and protected contact points",
            "Wheel chock planning for secure transport",
            "Non-running and project bike options",
            "Route and destination access reviewed",
        ],
        "process_steps": [
            {"title": "Bike details", "description": "Share the make, model, condition, and whether it rolls."},
            {"title": "Transport setup", "description": "Dispatch plans chocks, straps, and any loading assistance."},
            {"title": "Load and secure", "description": "The motorcycle is loaded with a dedicated securement setup."},
            {"title": "Delivery", "description": "Delivery is confirmed at the agreed destination."},
        ],
        "related": ["flatbed-towing", "rv-transportation", "vehicle-recovery"],
    },
    {
        "slug": "rv-transportation",
        "title": "RV Transportation",
        "category": Service.Category.TRANSPORT,
        "summary": "Transport planning for motorhomes, travel trailers, and recreational vehicles.",
        "hero_image_url": "/images/service-rv.jpg",
        "icon": "caravan",
        "featured": False,
        "sort_order": 90,
        "description": """Recreational vehicles vary widely in size, weight, and towing configuration. A safe plan starts with the actual dimensions rather than assumptions.

We ask for the vehicle type, approximate length and weight, whether it runs, and what access exists at both ends of the move. Slide-outs, awnings, and loose equipment should be secured before transport.

Depending on the request, the solution may involve a flatbed, a heavy-duty wrecker, or a specialized trailer. Dispatch will confirm the equipment before committing to the job.

RV availability and any permit requirements are reviewed as part of the quote. For bigger units, extra lead time is often necessary.""",
        "benefits": [
            "Dimensions and weight reviewed before dispatch",
            "Access checked at pickup and destination",
            "Equipment matched to the RV type",
            "Permit and lead-time considerations discussed",
        ],
        "process_steps": [
            {"title": "RV profile", "description": "Share the type, length, weight, running condition, and access."},
            {"title": "Equipment review", "description": "Dispatch confirms a suitable transport approach and timing."},
            {"title": "Prepared loading", "description": "The unit is secured and any loose components are addressed."},
            {"title": "Destination delivery", "description": "Delivery is completed with access confirmed in advance."},
        ],
        "related": ["heavy-duty-towing", "flatbed-towing", "equipment-transportation"],
    },
    {
        "slug": "equipment-transportation",
        "title": "Equipment Transportation",
        "category": Service.Category.TRANSPORT,
        "summary": "Transport for compact equipment, attachments, tools, and commercial machinery.",
        "hero_image_url": "/images/service-equipment.jpg",
        "icon": "package",
        "featured": False,
        "sort_order": 100,
        "description": """Moving equipment is a logistics task, not just a towing job. Weight distribution, attachment points, clearance, and loading surface all matter.

We ask for the equipment type, dimensions and weight if known, lifting points, and whether the item is operational. Site access and surface conditions at both ends are part of the review.

The transport solution may be an equipment trailer, flatbed, or another option based on the load. Proper securement is planned before arrival so the job does not stall at the curb.

If the dimensions or weight are uncertain, say so. Dispatch can discuss how to verify them rather than guessing.""",
        "benefits": [
            "Load and site details captured up front",
            "Securement planned around the equipment",
            "Options for non-operational equipment",
            "Straightforward commercial coordination",
        ],
        "process_steps": [
            {"title": "Equipment details", "description": "Share type, dimensions, weight, and operating condition."},
            {"title": "Site review", "description": "Dispatch checks access, surfaces, and any lifting needs."},
            {"title": "Transport plan", "description": "The right trailer or truck is selected and secured for the load."},
            {"title": "Unload coordination", "description": "Destination access and unloading expectations are confirmed."},
        ],
        "related": ["heavy-equipment-transportation", "flatbed-towing", "container-transportation"],
    },
    {
        "slug": "heavy-equipment-transportation",
        "title": "Heavy Equipment Transportation",
        "category": Service.Category.TRANSPORT,
        "summary": "Planned heavy equipment moves with weight, permits, and access reviewed before booking.",
        "hero_image_url": "/images/service-heavy-equipment.jpg",
        "icon": "construction",
        "featured": False,
        "sort_order": 110,
        "description": """Heavy equipment moves require accurate information and realistic planning. Oversize loads may need permits, route review, pilot support, or specific loading equipment.

We capture the machine type, dimensions, weight, attachments, and loading condition. The pickup and destination surfaces are reviewed along with overhead or roadside constraints.

Our team will tell you what information is still missing before providing a firm plan. It is better to ask one more question than to send the wrong trailer.

Equipment availability, permits, and pricing are confirmed after review. Complex moves may require a lead time that is discussed with the customer.""",
        "benefits": [
            "Dimension and weight-driven planning",
            "Permit and route considerations identified",
            "Loading and unloading access reviewed",
            "No unverified commitments for complex moves",
        ],
        "process_steps": [
            {"title": "Machine profile", "description": "Share the type, dimensions, weight, and attachments."},
            {"title": "Route and permit review", "description": "Constraints are identified before equipment is committed."},
            {"title": "Loading plan", "description": "Suitable transport and securement are arranged."},
            {"title": "Delivered and documented", "description": "The move is completed and delivery is confirmed."},
        ],
        "related": ["equipment-transportation", "heavy-duty-towing", "container-transportation"],
    },
    {
        "slug": "container-transportation",
        "title": "Container Transportation",
        "category": Service.Category.TRANSPORT,
        "summary": "Container relocation support with load, weight, and site access reviewed before dispatch.",
        "hero_image_url": "/images/service-container.jpg",
        "icon": "container",
        "featured": False,
        "sort_order": 120,
        "description": """Containers are straightforward to move only when the load, weight, and site conditions are known. A container that is overloaded, unsecured, or positioned with poor access can turn a simple relocation into a safety problem.

We ask for the container size, estimated gross weight, contents, ground conditions, and whether lifting equipment is available at each site. Destination access and placement are confirmed before transport.

The right combination of truck, trailer, and loading method is selected from those details. Some moves require additional coordination that is not visible from a photograph.

Container transport is quoted after review. The request form is the start of that process, not an instant booking.""",
        "benefits": [
            "Weight and contents reviewed before booking",
            "Pickup and placement access confirmed",
            "Proper truck and trailer matching",
            "Coordination for loading equipment where needed",
        ],
        "process_steps": [
            {"title": "Container details", "description": "Share size, contents, estimated gross weight, and condition."},
            {"title": "Access assessment", "description": "Pickup and destination ground and placement are reviewed."},
            {"title": "Transport arrangement", "description": "Suitable equipment and loading methods are confirmed."},
            {"title": "Placement and closeout", "description": "The container is delivered to the planned position."},
        ],
        "related": ["heavy-equipment-transportation", "heavy-duty-towing", "equipment-transportation"],
    },
]

FAQS = [
    ("Is submitting the online form a confirmed booking?", "No. Submitting the request sends your details to dispatch for review. A request is only confirmed after you speak with our team and receive confirmation of availability, pricing, and scheduling."),
    ("How quickly will someone respond?", "Response times depend on the time of day, location, and current call volume. The form gives us the information we need to review quickly. For an active emergency, call the dispatch number."),
    ("What information helps you respond faster?", "The vehicle type, condition, exact pickup location, destination, and a phone number where you can be reached. Photos and access notes are helpful when available."),
    ("Can you transport electric vehicles?", "Electric vehicles are generally best moved on a flatbed so all wheels remain off the road. Let dispatch know the make, model, and whether the vehicle can roll so the right equipment is assigned."),
    ("Do you operate 24/7?", "Hours and dispatch coverage are set for each operating region. The online form can be submitted at any time, but a request does not guarantee immediate dispatch outside confirmed operating hours."),
    ("How is pricing determined?", "Pricing considers the service, equipment, distance, access, time of day, and any special handling. Dispatch will explain the quote before the job is confirmed. The website form does not charge a card."),
    ("Can you transport a vehicle to another city?", "Yes, longer-distance transport can be requested. Include both locations in the form and dispatch will review route and equipment requirements before quoting."),
    ("What if I do not know the destination?", "That is common. Select the unknown-destination option and tell us what you know. Dispatch can help identify a repair facility or secure storage option."),
    ("Can I cancel a request?", "Yes. Contact dispatch as soon as your plans change. Cancellation terms depend on the stage of the job; a confirmed or dispatched request may have different conditions from one under review."),
    ("Which areas do you serve?", "Coverage is managed in the service areas section of this website. A listed city indicates the area configured for this site, but you should confirm availability with dispatch for time-sensitive jobs."),
]

SERVICE_FAQS = {
    "light-duty-towing": [
        ("Will my car be lifted or put on a flatbed?", "It depends on the vehicle, its condition, and the access at the pickup. Dispatch reviews those details and confirms the loading method before the truck is sent. Low-clearance, all-wheel-drive, electric, or damaged vehicles are generally better suited to a flatbed."),
        ("Can you pick up from a parking garage?", "Often, but access matters. Garage height, turning space, and the vehicle's position should be included in your request. If the truck cannot enter safely, dispatch will discuss an alternative plan with you."),
    ],
    "medium-duty-towing": [
        ("Do you tow loaded box trucks?", "Tell us whether the vehicle is loaded and what it is carrying. Cargo, weight distribution, and the loading location are reviewed before dispatch confirms equipment and terms."),
        ("Can you coordinate with a fleet manager?", "Yes. Include the fleet contact's name and phone number in the notes. Dispatch will coordinate access, loading, and delivery updates with the contact you provide."),
    ],
    "heavy-duty-towing": [
        ("Can you confirm equipment before seeing the scene?", "We ask for configuration, estimated weight, cargo, and site details so dispatch can plan. However, the final recovery approach may change if conditions at the scene differ. Safety always takes priority."),
        ("What should I do at a highway breakdown?", "Move to the safest place you can and follow directions from emergency services or authorities. Then call dispatch with the location, vehicle configuration, and whether the unit can move."),
    ],
    "roadside-assistance": [
        ("Can you bring fuel or boost a battery?", "Roadside availability varies by location and equipment. Describe the issue so dispatch can confirm what can be done safely and whether a tow is the better option."),
        ("What if the roadside repair does not work?", "The operator will stop if the fix is not safe or practical. Dispatch can then discuss a towing option based on the vehicle and location."),
    ],
    "accident-recovery": [
        ("Should I move my vehicle after an accident?", "Only if it is safe and authorities direct you to do so. Do not move a damaged vehicle if there may be leaks, structural damage, or a risk to people or traffic."),
        ("Can you coordinate with the repair shop?", "Yes. Provide the shop information or tell us if you need a destination recommendation. We will confirm the destination and access details before recovery."),
    ],
    "vehicle-recovery": [
        ("Can you recover a vehicle from a ditch or soft ground?", "This depends on the vehicle, slope, ground conditions, and nearby hazards. Provide an accurate location and photos if possible so dispatch can plan the approach."),
        ("What if the vehicle is far off-road?", "Some locations require specialized equipment or a different access plan. Dispatch will review the details with you and confirm whether the job can be completed safely."),
    ],
    "flatbed-towing": [
        ("Is a flatbed suitable for an electric vehicle?", "A flatbed is often preferred for electric and all-wheel-drive vehicles because all four wheels stay off the road. Confirm the vehicle details so the right deck and securement are selected."),
        ("Can you transport a vehicle that does not roll?", "Yes, subject to the vehicle's condition and loading access. Tell us about the brakes, steering, tires, and keys so the operator can arrive prepared."),
    ],
    "motorcycle-transportation": [
        ("How is a motorcycle secured?", "The plan uses wheel chocks, soft tie-downs, and appropriate contact points to avoid damage to plastics, controls, and suspension. The exact setup depends on the bike."),
        ("Do you transport project or non-running motorcycles?", "Yes, request this when the bike cannot be safely rolled. Loading may require additional equipment or assistance, which dispatch will review before confirming."),
    ],
    "rv-transportation": [
        ("Do you need the RV's exact dimensions?", "Yes. Length, height, weight, and access at both ends are central to selecting equipment and confirming whether any permits are needed. Provide the best figures you have and tell us if they are estimates."),
        ("Can you move a travel trailer?", "RV transport is reviewed case by case. Include the type, length, weight, hitch or support details, and whether it is a motorhome or towable unit."),
    ],
    "equipment-transportation": [
        ("What if I do not know the equipment weight?", "Tell us that it is an estimate or unknown. Dispatch may ask for specifications or discuss a verification method before confirming the transport plan."),
        ("Can you load equipment without a forklift?", "That depends on the equipment and site. Include any lifting points, attachments, and available loading equipment so dispatch can confirm what is required."),
    ],
    "heavy-equipment-transportation": [
        ("Do oversize moves need permits?", "Some do. Route, dimensions, and weight determine whether permits or other arrangements are required. Dispatch will identify those requirements during review."),
        ("How much lead time should I allow?", "Complex moves may need planning time for equipment, permits, and access. Submit the request as early as possible and a dispatcher will discuss the realistic timeline."),
    ],
    "container-transportation": [
        ("Can you move a loaded container?", "This depends on the estimated gross weight, condition, and loading/placement equipment. Never guess the weight; dispatch will review the details before confirming."),
        ("Does the site need a crane?", "Some placements require lifting equipment that is separate from the transport truck. Identify what is available at pickup and destination so the plan can be confirmed accurately."),
    ],
}

AREAS = [
    ("Toronto", "Ontario", "Toronto requests include downtown cores, arterial roads, and highway pickups. Dispatch confirms access details such as garage height and curb restrictions before equipment is assigned."),
    ("Mississauga", "Ontario", "From industrial parks to residential streets, Mississauga pickup planning includes site access, loading conditions, and destination coordination."),
    ("Brampton", "Ontario", "Brampton service requests are reviewed for location safety, vehicle type, and equipment access, including commercial and fleet vehicles."),
    ("Vaughan", "Ontario", "Vaughan coverage includes highway corridors and business parks. Include unit numbers, entrance details, and site contacts for commercial pickups."),
    ("Markham", "Ontario", "Markham requests cover passenger vehicles, light commercial units, and transport coordination. Dispatch will confirm access and availability."),
    ("Scarborough", "Ontario", "Scarborough service requests include residential, retail, and industrial locations. Accurate pickup notes help avoid delays at constrained sites."),
]

FLEET = [
    ("Light-Duty Wrecker", "light-duty-wrecker", "Light-Duty", "A versatile wrecker configured for passenger cars, SUVs, and light pickups. The operator confirms the vehicle and pickup environment before loading.", "/images/fleet-tow-unit.jpg", 3500, 5.5, True, 10),
    ("Medium-Duty Flatbed", "medium-duty-flatbed", "Medium-Duty", "Flatbed transport with a longer deck for vans, light commercial vehicles, and low-clearance passenger vehicles.", "/images/service-flatbed.jpg", 7500, 6.5, True, 20),
    ("Heavy-Duty Wrecker", "heavy-duty-wrecker", "Heavy-Duty", "Heavy recovery equipment intended for commercial vehicle requests that have been assessed by dispatch.", "/images/fleet-heavy.jpg", 25000, None, True, 30),
    ("Equipment Carrier", "equipment-carrier", "Specialty Transport", "A trailer and securement setup for compact equipment and attachments. Load dimensions and weight must be confirmed before booking.", "/images/service-equipment.jpg", 10000, 7.0, False, 40),
    ("Motorcycle Carrier", "motorcycle-carrier", "Specialty Transport", "Dedicated motorcycle transport setup with wheel chocks and soft tie-down points.", "/images/service-motorcycle.jpg", 500, 3.0, False, 50),
    ("RV Transport Unit", "rv-transport-unit", "Specialty Transport", "Transport support for recreational vehicles after dimensions, weight, and site access have been reviewed.", "/images/service-rv.jpg", 12000, 9.0, False, 60),
]

PAGES = [
    {
        "slug": "privacy-policy",
        "title": "Privacy Policy",
        "subtitle": "How this website collects, uses, and protects information.",
        "body": """This page is a sample privacy policy prepared for development of the website. It must be reviewed by qualified legal counsel and updated with the company's verified legal details before launch.

## Information we collect
When you submit a service request or contact form, we collect the information you provide, including your name, phone number, email address, vehicle details, pickup and destination information, and any notes you choose to share. We may also collect basic technical information required to operate and secure the website.

## How we use information
We use the information to review and coordinate service requests, respond to enquiries, provide updates, maintain operational records, and improve the website. We do not sell personal information.

## Sharing
Information may be shared with service providers or team members involved in fulfilling a request, or where required by law. We do not store payment card details on this website.

## Retention and security
We retain information only as long as needed for the purposes above and for legitimate business or legal requirements. We use reasonable technical and organizational safeguards, but no internet transmission is completely secure.

## Your choices
You can contact us to ask about access, correction, or deletion of the personal information you have submitted, subject to applicable law and record-keeping obligations.

## Contact
Questions about privacy can be directed to the contact details listed on the Contact page. Replace this sample copy with the company's reviewed policy before taking the site live.""",
        "seo_title": "Privacy Policy | Roadline Towing & Transport",
        "seo_description": "How service request and contact information is collected, used, and protected.",
    },
    {
        "slug": "terms-and-conditions",
        "title": "Terms and Conditions",
        "subtitle": "Terms for using this website and requesting services.",
        "body": """This page is a sample terms and conditions document prepared for website development. It is not legal advice and must be reviewed and adapted by qualified counsel before launch.

## Request submission
Submitting a request through this website is an invitation for our team to review the job. It does not create a confirmed service contract, guarantee a response time, or lock in pricing. A job is confirmed only after dispatch accepts the request and communicates the applicable terms.

## Pricing and payment
Pricing depends on the service, equipment, distance, access, timing, and conditions. Quotes may change if the facts at the scene differ materially from the information provided. This website does not accept payment card details.

## Customer responsibilities
You agree to provide accurate information about the vehicle, location, condition, and access. You are responsible for removing personal valuables where practical and for disclosing known hazards or unsafe conditions.

## Service limitations
Service availability, equipment, response times, and geographic coverage are subject to operational conditions. We may decline or stop a job when it cannot be completed safely or lawfully. Directions from emergency services and authorities take precedence.

## Liability and disputes
Any service performed is subject to the final written terms provided or agreed at the time of booking. Nothing on this sample page is a substitute for a reviewed service agreement.

## Contact
For questions about these terms, use the contact details on the Contact page. Replace this sample copy before launch.""",
        "seo_title": "Terms and Conditions | Roadline Towing & Transport",
        "seo_description": "Terms governing use of this website and the request-a-tow service.",
    },
]


class Command(BaseCommand):
    help = "Create or update editable sample website content."

    @transaction.atomic
    def handle(self, *args, **options):
        if not settings.DEBUG and not settings.DEMO_CONTENT_ENABLED:
            raise CommandError(
                "Sample content is disabled in this environment. Set "
                "DEMO_CONTENT_ENABLED=true only for an intentional demonstration "
                "deployment."
            )
        self.stdout.write("Seeding demonstration content...")
        settings_obj = CompanySettings.objects.first()
        if settings_obj is None:
            settings_obj = CompanySettings()
        settings_obj.company_name = "Roadline Towing & Transport"
        settings_obj.legal_name = "Roadline Towing & Transport (Sample)"
        settings_obj.tagline = "Capable equipment. Careful operators. Clear communication."
        settings_obj.description = (
            "A sample towing, recovery, and transportation website for an Ontario-based "
            "operation. Every operational detail on this site is editable demonstration "
            "content and must be replaced with verified company information before launch."
        )
        settings_obj.hero_eyebrow = "24/7 dispatch intake - Ontario, Canada"
        settings_obj.hero_title = "When the road stops,"
        settings_obj.hero_highlight = "we keep you moving."
        settings_obj.hero_subtitle = (
            "Light-duty towing, heavy recovery, roadside support, and specialized "
            "transport - coordinated by real people who ask the right questions before "
            "equipment is dispatched."
        )
        settings_obj.hero_image_url = "/images/hero-tow-truck.jpg"
        settings_obj.primary_phone = "(416) 555-0147"
        settings_obj.emergency_phone = "1-800-555-0199"
        settings_obj.email = "dispatch@roadline.example"
        settings_obj.city = "Toronto"
        settings_obj.region = "Ontario"
        settings_obj.service_region = "Greater Toronto Area & surrounding regions"
        settings_obj.hours = {
            "monday": "24-hour dispatch intake",
            "tuesday": "24-hour dispatch intake",
            "wednesday": "24-hour dispatch intake",
            "thursday": "24-hour dispatch intake",
            "friday": "24-hour dispatch intake",
            "saturday": "24-hour dispatch intake",
            "sunday": "24-hour dispatch intake",
            "note": "Sample schedule. Confirm real dispatch hours before launch.",
        }
        settings_obj.social_links = {}
        settings_obj.notification_emails = ["dispatch@roadline.example"]
        settings_obj.request_prefix = "RDL"
        settings_obj.demo_notice = (
            "Demonstration website. Contact details, coverage, fleet records, and "
            "testimonials are editable sample content, not verified company facts."
        )
        settings_obj.is_configured = False
        settings_obj.save()
        self.stdout.write("  Company settings ready.")

        service_map = {}
        for data in SERVICES:
            related_slugs = data.pop("related")
            service, _ = Service.objects.update_or_create(
                slug=data["slug"],
                defaults={**data, "seo_title": data.get("seo_title") or f'{data["title"]} | Roadline Towing & Transport', "seo_description": data.get("seo_description") or data["summary"]},
            )
            service_map[service.slug] = service
            data["related"] = related_slugs
        for data in SERVICES:
            service = service_map[data["slug"]]
            service.related_services.set(
                [service_map[slug] for slug in data["related"] if slug in service_map]
            )
        self.stdout.write(f"  {len(service_map)} services ready.")

        for index, (question, answer) in enumerate(FAQS, start=1):
            Faq.objects.update_or_create(
                question=question,
                defaults={
                    "answer": answer,
                    "category": Faq.Category.GENERAL,
                    "sort_order": index * 10,
                    "is_published": True,
                },
            )
        service_faq_count = 0
        for slug, items in SERVICE_FAQS.items():
            service = service_map[slug]
            for index, (question, answer) in enumerate(items, start=1):
                Faq.objects.update_or_create(
                    question=question,
                    service=service,
                    defaults={
                        "answer": answer,
                        "category": Faq.Category.SERVICE,
                        "sort_order": index * 10,
                        "is_published": True,
                    },
                )
                service_faq_count += 1
        self.stdout.write(
            f"  {len(FAQS)} general and {service_faq_count} service FAQs ready."
        )

        for index, (city, region, description) in enumerate(AREAS, start=1):
            ServiceArea.objects.update_or_create(
                city=city,
                region=region,
                defaults={
                    "slug": f"{city.lower().replace(' ', '-')}-{region.lower()}",
                    "country": "Canada",
                    "description": description,
                    "coverage_note": "Sample coverage area. Confirm service availability with dispatch.",
                    "featured": index <= 4,
                    "is_active": True,
                    "is_sample": True,
                    "sort_order": index * 10,
                },
            )
        self.stdout.write(f"  {len(AREAS)} service areas ready.")

        category_names = ["Light-Duty", "Medium-Duty", "Heavy-Duty", "Specialty Transport"]
        category_map = {}
        for index, name in enumerate(category_names, start=1):
            category, _ = VehicleCategory.objects.update_or_create(
                name=name,
                defaults={
                    "slug": name.lower().replace(" ", "-"),
                    "description": {
                        "Light-Duty": "Passenger vehicles, SUVs, and light pickups.",
                        "Medium-Duty": "Commercial vans, box trucks, and medium units.",
                        "Heavy-Duty": "Tractors, trailers, buses, and heavy commercial vehicles.",
                        "Specialty Transport": "Motorcycles, RVs, equipment, and containers.",
                    }[name],
                    "sort_order": index * 10,
                    "is_active": True,
                },
            )
            category_map[name] = category
        for index, (
            name,
            slug,
            category,
            description,
            image_url,
            capacity,
            deck,
            featured,
            order,
        ) in enumerate(FLEET, start=1):
            Vehicle.objects.update_or_create(
                unit_number=f"DEMO-{name.upper().replace(' ', '-')[:12]}",
                defaults={
                    "name": name,
                    "category": category_map[category],
                    "description": description,
                    "image_url": image_url,
                    "plate_number": f"DEMO-{index:03d}",
                    "capacity_kg": capacity,
                    "deck_length_m": deck,
                    "specs": [
                        {"label": "Unit type", "value": name},
                        {"label": "Dispatch", "value": "Details confirmed at booking"},
                    ],
                    "availability": Vehicle.Availability.AVAILABLE,
                    "is_active": True,
                    "is_featured": featured,
                    "is_demo": True,
                    "sort_order": order,
                },
            )
        self.stdout.write(f"  {len(FLEET)} fleet units ready.")

        for index, (name, note) in enumerate(
            [
                ("Sample Driver A", "Development record. Replace with a verified driver profile."),
                ("Sample Driver B", "Development record. Replace with a verified driver profile."),
            ],
            start=1,
        ):
            Driver.objects.update_or_create(
                full_name=name,
                defaults={
                    "phone": f"(416) 555-{140 + index:04d}",
                    "email": f"driver{index}@roadline.example",
                    "licence_number": f"DEMO-G-{index:03d}",
                    "licence_class": "G",
                    "employment_status": Driver.EmploymentStatus.ACTIVE,
                    "availability": Driver.Availability.AVAILABLE,
                    "notes": note,
                    "is_demo": True,
                },
            )
        self.stdout.write("  2 sample drivers ready.")

        testimonial_data = [
            (
                "Sample Client A",
                "Fleet coordinator (illustrative)",
                "Toronto",
                "The dispatcher asked the right questions before sending a truck. That made the pickup much smoother than I expected.",
            ),
            (
                "Sample Client B",
                "Vehicle owner (illustrative)",
                "Mississauga",
                "Clear updates from the first call to delivery. I knew what was happening and what it would cost.",
            ),
            (
                "Sample Client C",
                "Site manager (illustrative)",
                "Vaughan",
                "They took the time to understand the access constraints instead of showing up with the wrong equipment.",
            ),
        ]
        for index, (author, company, city, quote) in enumerate(testimonial_data, start=1):
            Testimonial.objects.update_or_create(
                author_name=author,
                defaults={
                    "company": company,
                    "city": city,
                    "quote": quote,
                    "rating": 5,
                    "is_sample": True,
                    "consent_confirmed": False,
                    "is_published": True,
                    "sort_order": index * 10,
                },
            )
        self.stdout.write("  3 labelled sample testimonials ready.")

        for page_data in PAGES:
            WebsitePage.objects.update_or_create(
                slug=page_data["slug"],
                defaults={
                    **page_data,
                    "template": WebsitePage.Template.LEGAL,
                    "is_published": True,
                    "last_reviewed_at": date(2026, 11, 1),
                },
            )
        self.stdout.write("  Legal pages ready.")

        self.stdout.write(
            self.style.SUCCESS(
                "Sample content seeded. Review Company Settings and all sample flags "
                "in Django Admin before launch."
            )
        )
