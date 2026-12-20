export const chapters = [
  {
    id:1, area:"Mechanics", name:"Physical Quantities",
    np:"भौतिक परिमाणहरू", topic:"Measurement, dimensions and significant figures",
    formula:"[v] = LT⁻¹",
    experiment:"Measurement and dimensional analysis",
    type:"measure", a:"Length", b:"Time", unitA:"m", unitB:"s",
    description:"Physical quantities are expressed using a numerical value and a unit. Dimensional analysis checks the consistency of physical equations.",
    viva:["What is a physical quantity?","What is a fundamental quantity?","What is dimensional formula?"]
  },
  {
    id:2, area:"Mechanics", name:"Vectors", np:"भेक्टरहरू",
    topic:"Vector addition, resolution and products",
    formula:"R = √(A² + B² + 2AB cos θ)",
    experiment:"Vector addition experiment", type:"vector",
    description:"A vector has both magnitude and direction. Vectors can be resolved into perpendicular components.",
    viva:["What is a vector?","What is a unit vector?","What is scalar product?"]
  },
  {
    id:3, area:"Mechanics", name:"Kinematics", np:"शुद्धगतिकी",
    topic:"Velocity, acceleration and projectile motion",
    formula:"s = ut + ½at²",
    experiment:"Projectile motion simulator", type:"projectile",
    description:"Kinematics describes motion without studying the forces responsible for it.",
    viva:["Define velocity.","What is acceleration?","What is projectile motion?"]
  },
  {
    id:4, area:"Mechanics", name:"Dynamics", np:"बलगतिकी",
    topic:"Newton's laws, momentum, torque and friction",
    formula:"F = ma",
    experiment:"Newton's second law experiment", type:"force",
    description:"Dynamics studies motion and the forces that produce or change motion.",
    viva:["State Newton's second law.","Define momentum.","What is friction?"]
  },
  {
    id:5, area:"Mechanics", name:"Work, Energy and Power",
    np:"कार्य, ऊर्जा र शक्ति", topic:"Work, kinetic energy and conservation",
    formula:"W = Fs cos θ;  KE = ½mv²",
    experiment:"Work and energy transformation", type:"energy",
    description:"Work is energy transferred by a force through displacement. Energy can change form while total energy is conserved in an isolated system.",
    viva:["Define work.","What is kinetic energy?","Define power."]
  },
  {
    id:6, area:"Mechanics", name:"Circular Motion", np:"वृत्ताकार गति",
    topic:"Angular motion and centripetal force",
    formula:"a = v²/r;  F = mv²/r",
    experiment:"Circular motion simulator", type:"circular",
    description:"An object moving along a circular path has centripetal acceleration directed towards the centre.",
    viva:["What is angular velocity?","Define centripetal force.","What is banking of roads?"]
  },
  {
    id:7, area:"Mechanics", name:"Gravitation", np:"गुरुत्वाकर्षण",
    topic:"Universal gravitation, satellites and escape velocity",
    formula:"F = GMm/r²",
    experiment:"Gravitational force model", type:"gravity",
    description:"Every mass attracts every other mass. The gravitational force depends on the masses and their separation.",
    viva:["State Newton's law of gravitation.","What is gravitational field strength?","Define escape velocity."]
  },
  {
    id:8, area:"Mechanics", name:"Elasticity", np:"प्रत्यास्थता",
    topic:"Stress, strain and Hooke's law",
    formula:"F = kx;  Stress = F/A",
    experiment:"Hooke's law simulator", type:"spring",
    description:"Within the elastic limit, extension is proportional to applied force for an ideal spring.",
    viva:["State Hooke's law.","Define stress.","What is Young's modulus?"]
  },
  {
    id:9, area:"Heat and Thermodynamics", name:"Heat and Temperature",
    np:"ताप र तापक्रम", topic:"Thermal energy and thermal equilibrium",
    formula:"Q = mcΔT",
    experiment:"Heating and temperature change", type:"heat",
    description:"Temperature indicates the thermal state of a body. Heat is energy transferred due to a temperature difference.",
    viva:["Define temperature.","What is thermal equilibrium?","What is specific heat capacity?"]
  },
  {
    id:10, area:"Heat and Thermodynamics", name:"Thermal Expansion",
    np:"तापीय प्रसार", topic:"Linear, area and volume expansion",
    formula:"ΔL = αL₀ΔT",
    experiment:"Linear expansion model", type:"expansion",
    description:"Most materials expand when heated. The amount of expansion depends on material, original size and temperature change.",
    viva:["What is linear expansion?","Define coefficient of expansion.","Why are expansion joints used?"]
  },
  {
    id:11, area:"Heat and Thermodynamics", name:"Quantity of Heat",
    np:"तापको मात्रा", topic:"Specific heat and latent heat",
    formula:"Q = mcΔT;  Q = mL",
    experiment:"Specific heat capacity model", type:"heat",
    description:"The heat needed to change temperature depends on mass, specific heat capacity and temperature change.",
    viva:["Define latent heat.","What is specific heat capacity?","What is change of state?"]
  },
  {
    id:12, area:"Heat and Thermodynamics", name:"Rate of Heat Flow",
    np:"ताप प्रवाह दर", topic:"Conduction, convection and radiation",
    formula:"Q/t = kAΔT/L",
    experiment:"Thermal conduction model", type:"conduction",
    description:"Heat transfers through conduction, convection and radiation. Thermal conductivity describes conduction through a material.",
    viva:["What is conduction?","What is convection?","Can radiation travel through vacuum?"]
  },
  {
    id:13, area:"Heat and Thermodynamics", name:"Ideal Gas",
    np:"आदर्श ग्यास", topic:"Gas laws and kinetic theory",
    formula:"PV = nRT",
    experiment:"Pressure-volume relationship", type:"gas",
    description:"An ideal gas is a model whose particles are treated as point particles with negligible intermolecular forces except during collisions.",
    viva:["State the ideal gas equation.","What is an ideal gas?","What is absolute temperature?"]
  },
  {
    id:14, area:"Wave and Optics", name:"Reflection at Curved Mirrors",
    np:"वक्र ऐनामा परावर्तन", topic:"Concave and convex mirrors",
    formula:"1/f = 1/v + 1/u",
    experiment:"Curved mirror ray diagram", type:"mirror",
    description:"Curved mirrors form images by reflection. Image position and nature depend on object position and mirror type.",
    viva:["What is the principal focus?","Differentiate concave and convex mirrors.","What is focal length?"]
  },
  {
    id:15, area:"Wave and Optics", name:"Refraction at Plane Surfaces",
    np:"समतल सतहमा अपवर्तन", topic:"Snell's law and refractive index",
    formula:"n₁ sin i = n₂ sin r",
    experiment:"Refraction through glass slab", type:"refraction",
    description:"Refraction is the change in direction of light when it passes between media with different refractive indices.",
    viva:["State Snell's law.","Define refractive index.","What is the normal?"]
  },
  {
    id:16, area:"Wave and Optics", name:"Refraction Through Prisms",
    np:"प्रिज्मद्वारा अपवर्तन", topic:"Deviation and minimum deviation",
    formula:"n = sin((A + Dm)/2) / sin(A/2)",
    experiment:"Prism ray tracing", type:"prism",
    description:"A prism refracts light at two surfaces and produces an angular deviation.",
    viva:["What is angle of prism?","Define angle of deviation.","What is minimum deviation?"]
  },
  {
    id:17, area:"Wave and Optics", name:"Lenses",
    np:"लेन्स", topic:"Convex and concave lenses",
    formula:"1/f = 1/v - 1/u",
    experiment:"Lens image formation", type:"lens",
    description:"A lens refracts light to form images. The image depends on lens type and object distance.",
    viva:["What is optical centre?","Differentiate convex and concave lens.","Define power of a lens."]
  },
  {
    id:18, area:"Wave and Optics", name:"Dispersion",
    np:"वर्ण विक्षेपण", topic:"Spectrum and dispersion of light",
    formula:"n = c/v",
    experiment:"Dispersion through prism", type:"dispersion",
    description:"Dispersion is the separation of white light into colours because refractive index depends on wavelength.",
    viva:["What is dispersion?","What is spectrum?","Why does white light split into colours?"]
  },
  {
    id:19, area:"Electricity and Magnetism", name:"Electric Charges",
    np:"विद्युत आवेश", topic:"Charging and Coulomb's law",
    formula:"F = k|q₁q₂|/r²",
    experiment:"Electric force model", type:"charges",
    description:"Electric charge is a property of matter. Like charges repel and unlike charges attract.",
    viva:["What is electric charge?","State Coulomb's law.","What is charging by induction?"]
  },
  {
    id:20, area:"Electricity and Magnetism", name:"Electric Field",
    np:"विद्युत क्षेत्र", topic:"Field strength and field lines",
    formula:"E = F/q",
    experiment:"Electric field visualizer", type:"field",
    description:"An electric field describes the force experienced per unit positive test charge.",
    viva:["Define electric field.","What are field lines?","What is electric flux?"]
  },
  {
    id:21, area:"Electricity and Magnetism", name:"Electric Potential",
    np:"विद्युत विभव", topic:"Potential and potential energy",
    formula:"V = W/q",
    experiment:"Electric potential model", type:"potential",
    description:"Electric potential is the work done per unit positive charge in bringing it from a reference point.",
    viva:["Define electric potential.","What is potential difference?","What is an equipotential surface?"]
  },
  {
    id:22, area:"Electricity and Magnetism", name:"Capacitors",
    np:"सन्धारित्र", topic:"Capacitance and stored energy",
    formula:"C = Q/V;  U = ½CV²",
    experiment:"Charging and discharging capacitor", type:"capacitor",
    description:"A capacitor stores electric charge and energy in an electric field between conductors.",
    viva:["Define capacitance.","What is a dielectric?","How are capacitors connected in parallel?"]
  },
  {
    id:23, area:"Electricity and Magnetism", name:"DC Circuits",
    np:"DC परिपथ", topic:"Ohm's law and circuit resistance",
    formula:"V = IR;  P = VI",
    experiment:"Ohm's law circuit", type:"circuit",
    description:"A DC circuit has current flowing in one direction. Ohm's law relates voltage, current and resistance for an ohmic conductor at constant physical conditions.",
    viva:["State Ohm's law.","Define resistance.","How are resistors connected in series?"]
  },
  {
    id:24, area:"Modern Physics", name:"Nuclear Physics",
    np:"नाभिकीय भौतिकशास्त्र", topic:"Mass defect and nuclear energy",
    formula:"E = mc²",
    experiment:"Mass-energy relationship model", type:"nuclear",
    description:"Nuclear physics studies atomic nuclei, their structure and energy changes. Mass and energy are related by Einstein's equation.",
    viva:["What is mass defect?","Define binding energy.","Differentiate fission and fusion."]
  },
  {
    id:25, area:"Modern Physics", name:"Solids",
    np:"ठोस पदार्थ", topic:"Energy bands and semiconductors",
    formula:"Conductivity depends on charge carriers",
    experiment:"Energy band model", type:"bands",
    description:"The energy-band model helps explain the electrical behaviour of conductors, insulators and semiconductors.",
    viva:["What is an energy band?","Differentiate conductor and insulator.","What is a semiconductor?"]
  },
  {
    id:26, area:"Modern Physics", name:"Recent Trends in Physics",
    np:"भौतिकशास्त्रका नयाँ प्रवृत्ति", topic:"Applications and modern developments",
    formula:"Depends on the physical model",
    experiment:"Physics applications visualizer", type:"modern",
    description:"Modern applications of physics connect scientific principles with technology, materials and measurement.",
    viva:["What is applied physics?","Give an example of modern physics application.","Why are physical models useful?"]
  }
];
